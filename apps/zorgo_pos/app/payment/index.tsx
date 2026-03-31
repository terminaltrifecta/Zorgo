// payment/index.ts for the pos

import "../../global.css";
import { Alert } from "react-native";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";

import useCartStore from "@zorgo/universal/store/CartStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import type { Order } from "@zorgo/universal";
import { calculateOrderTotal } from "@zorgo/universal/utils/priceUtils";
import StripeStore from "@zorgo/native/store/StripeStore";
import { PrinterStore } from "@zorgo/native/store";
import { API_BASE_URL } from "@zorgo/universal/constants";
import useSessionStore from "@zorgo/native/store/SessionStore";
import useCashStore from "@zorgo/native/store/CashStore";
import Complete from "./_components/Complete";
import CashPayment from "./_components/CashPayment";
import CollectingPayment from "./_components/CollectingPayment";
import NoOrder from "./_components/NoOrder";
import Loading from "./_components/Loading";
import AwaitingAction from "./_components/AwaitingAction";
import { Charge } from "@zorgo/universal";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

type PaymentState =
	| "awaiting_action"
	| "choose_amount"
	| "collecting_payment"
	| "cash_payment"
	| "complete"
	| "no_order"

type PaymentMethodChoice = "cash" | "card";


function parseOrderIdParam(
	raw: string | string[] | undefined,
): number | undefined {
	if (raw == null) return undefined;
	const s = Array.isArray(raw) ? raw[0] : raw;
	if (s === undefined || s === "") return undefined;
	const n = parseInt(String(s), 10);
	return Number.isFinite(n) && n > 0 ? n : undefined;
}


export default function Payment() {
	const router = useRouter();
	const params = useLocalSearchParams<{
		orderId?: string | string[];
	}>();

	const orderId = parseOrderIdParam(params.orderId);

	const selectedTip = useCartStore((state) => state.selectedTip) || 0;
	const [cashPaid, setCashPaid] = useState<number | null>(null);
	// Snapshot of what was owed at the moment the final cash payment was submitted.
	// displayTotal resets to the full order total once stillOwed hits 0, so we
	// freeze the owed amount here to give CashPayment the correct change-due value.
	const [chargedTotal, setChargedTotal] = useState(0);
	const [cardClientSecret, setCardClientSecret] = useState<string | null>(null);
	const [cardIntentLoading, setCardIntentLoading] = useState(false);
	const [selectedPaymentMethod, setSelectedPaymentMethod] =
		useState<PaymentMethodChoice | null>(null);

	const orders = useOrderStore((state) => state.orders);
	const orderFromStore = orderId
		? orders.find((o) => o.order_id === orderId)
		: undefined;

	const [fetchedOrder, setFetchedOrder] = useState<Order | undefined>();
	const [orderHydrateDone, setOrderHydrateDone] = useState(false);

	const [stillOwed, setStillOwed] = useState(0);
	// Remaining order balance (excluding tip) from create-payment-intent when the PI was created.
	const pendingCardRemainingBalanceRef = useRef<number | null>(null);
	// Exact cents to show on the card terminal screen (matches PaymentIntent amount).
	const [cardCollectionDisplayCents, setCardCollectionDisplayCents] = useState<
		number | null
	>(null);

	// Always load the order from the server for payment. The in-memory list can be
	// incomplete (e.g. optimistic create without subtotal, or partial realtime rows),
	// which previously short-circuited here and produced $0.00 totals.
	useEffect(() => {
		if (!orderId) {
			setFetchedOrder(undefined);
			setOrderHydrateDone(false);
			return;
		}
		let cancelled = false;
		setOrderHydrateDone(false);
		setFetchedOrder(undefined);
		useOrderStore
			.getState()
			.buildOrderObjects([orderId])
			.then((rows) => {
				if (!cancelled) {
					setFetchedOrder(rows[0]);
				}
			})
			.catch(() => {
				if (!cancelled) {
					setFetchedOrder(undefined);
				}
			})
			.finally(() => {
				if (!cancelled) {
					setOrderHydrateDone(true);
				}
			});
		return () => {
			cancelled = true;
		};
	}, [orderId]);

	const order = fetchedOrder ?? orderFromStore;

	// Prefer a positive DB subtotal; `subtotal: 0` is still a number, so `??`
	// would skip line-item math and wrongly show $0.00.
	const fullOrderSubtotal = useMemo(() => {
		if (!order) return 0;
		const computed = calculateOrderTotal(order);
		const db = order.subtotal;
		if (db != null && db > 0) return db;
		return computed || db || 0;
	}, [order]);

	// Amount already paid toward the order (excluding tip), mirroring backend paymentUtils.
	const amountPaidTowardOrder = useMemo(
		() =>
			(order?.charges ?? [])
				.filter((c) => c.charge_status === 1)
				.reduce((sum, c) => sum + ((c.total ?? 0) - (c.tip ?? 0)), 0),
		[order],
	);

	const taxRate = 0.06;
	const fallbackOrderTax = typeof order?.tax === "number"
		? order.tax
		: Math.round(fullOrderSubtotal * taxRate);
	const fallbackOrderServiceFee = order?.service_fee ?? 0;
	const fallbackOrderDiscount = order?.discount ?? 0;
	const fallbackOrderTotal = Math.max(
		0,
		fullOrderSubtotal + fallbackOrderTax + fallbackOrderServiceFee - fallbackOrderDiscount,
	);
	const fullOrderBalance = typeof order?.total === "number"
		? order.total
		: fallbackOrderTotal;
	const totalWithTax = Math.max(0, fullOrderBalance - amountPaidTowardOrder);
	const totalWithTip = totalWithTax + selectedTip;

	// When a partial payment has been made in this session, derive the display
	// total from stillOwed (server-authoritative remaining with tax) rather than
	// totalWithTax (in-memory order charges may not reflect new charges yet).

	const displayTotal = stillOwed > 0 ? stillOwed : totalWithTax;

	// Amount to show on the CollectingPayment screen and pass as totalAmount.
	// Must track displayTotal (not totalWithTax) so that after a partial payment
	// the card screen shows the remaining balance, not the full order total.
	// When stillOwed is 0 (no partial payment), this equals totalWithTip.
	const displayTotalWithTip = displayTotal + selectedTip;

	const [pageState, setPageState] = useState<PaymentState>("awaiting_action");


	// ── Handlers ─────────────────────────────────────────────────────────────
	const handleCancel = useCallback(() => {
		setCardClientSecret(null);
		pendingCardRemainingBalanceRef.current = null;
		setCardCollectionDisplayCents(null);
		setSelectedPaymentMethod(null);
		setPageState("awaiting_action"); // was: routing to "tip_selection" (ghost state)
	}, []);

	const handleCashAmountPicker = useCallback(() => {
		setSelectedPaymentMethod("cash");
		setPageState("choose_amount");
	}, []);

	const handleCardAmountPicker = useCallback(() => {
		setSelectedPaymentMethod("card");
		setPageState("choose_amount");
	}, []);

	const handleCardPaymentWithAmount = useCallback(
		async (amountPaid: number) => {
			if (!orderId) {
				setPageState("no_order");
				return;
			}
			setCardIntentLoading(true);
			setCardClientSecret(null);
			pendingCardRemainingBalanceRef.current = null;
			try {
				const effectiveRemaining = stillOwed > 0 ? stillOwed : totalWithTax;
				const chargeAmount = Math.min(amountPaid, effectiveRemaining);

				const { clientSecret, remainingBalance, chargeTotal } =
					await StripeStore.getState().getOrderPaymentIntent(
						orderId,
						selectedTip,
						chargeAmount,
					);
				if (!clientSecret) {
					throw new Error("No payment intent returned from server.");
				}
				pendingCardRemainingBalanceRef.current =
					typeof remainingBalance === "number" ? remainingBalance : 0;
				const fallbackPiCents = chargeAmount + selectedTip;
				setCardCollectionDisplayCents(chargeTotal ?? fallbackPiCents);
				setCardClientSecret(clientSecret);
				setPageState("collecting_payment");
			} catch (err) {
				const message =
					err instanceof Error ? err.message : "Could not start card payment.";
				Alert.alert("Card payment", message);
				setCardClientSecret(null);
				pendingCardRemainingBalanceRef.current = null;
				setCardCollectionDisplayCents(null);
			} finally {
				setCardIntentLoading(false);
			}
		},
		[orderId, selectedTip, stillOwed, totalWithTax],
	);

	const refreshOrderFromServer = useCallback(async () => {
		if (!orderId) return;
		try {
			const rows = await useOrderStore.getState().buildOrderObjects([orderId]);
			setFetchedOrder(rows[0]);
		} catch {
			// Keep existing local order if refresh fails.
		}
	}, [orderId]);

	const handleSuccessfulCardCollection = useCallback(() => {
		const rem = pendingCardRemainingBalanceRef.current;
		pendingCardRemainingBalanceRef.current = null;
		setCardCollectionDisplayCents(null);
		if (rem !== null && rem > 0) {
			setStillOwed(rem);
			setPageState("awaiting_action");
			void refreshOrderFromServer();
		} else {
			setPageState("complete");
			void refreshOrderFromServer();
		}
	}, [refreshOrderFromServer]);

	const handlePayLater = useCallback(() => {
		useCartStore.getState().resetOrder();
		router.replace("/menu");
	}, [router]);


	const handleCashPayment = async (amountPaid: number) => {
		const amountOwed = displayTotal;
		try {
			const headers = await useSessionStore.getState().getAuthHeaders();
			const res = await fetch(`${API_BASE_URL}/cash-charge`, {
				method: "POST",
				headers,
				body: JSON.stringify({
					orderId,
					amount: amountPaid, // send post-tax directly, backend caps at remaining
					sessionId: useCashStore.getState().activeSessionId,
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error("Failed to charge cash");

			setCashPaid(amountPaid);
			setChargedTotal(amountOwed);
			PrinterStore.getState().openRegister();
			useCashStore.getState().appendCharge(data.charge as Charge);

			const remaining = data.remainingBalance ?? 0;
			setStillOwed(remaining);

			setPageState(remaining > 0 ? "awaiting_action" : "cash_payment");
		} catch (error) {
			console.error("Failed to charge cash:", error);
		}
	};

	const handleAmountSelected = useCallback(
		(amountPaid: number) => {
			if (selectedPaymentMethod === "cash") {
				void handleCashPayment(amountPaid);
				return;
			}
			if (selectedPaymentMethod === "card") {
				void handleCardPaymentWithAmount(amountPaid);
				return;
			}
			Alert.alert("Payment method", "Please choose cash or card.");
			setPageState("awaiting_action");
		},
		[handleCardPaymentWithAmount, handleCashPayment, selectedPaymentMethod],
	);





	if (!orderId) {
		return <NoOrder />
	}

	if (!orderHydrateDone) {
		return <Loading />
	}

	if (!order) {
		return <NoOrder />
	}

	switch (pageState) {
		case "collecting_payment":
			return <CollectingPayment
				cardClientSecret={cardClientSecret}
				orderId={orderId}
				totalWithTip={
					cardCollectionDisplayCents ?? displayTotalWithTip
				}
				selectedTip={selectedTip}
				handleCancel={handleCancel}
				setCardClientSecret={setCardClientSecret}
				setPageState={setPageState}
				onSuccessfulPayment={handleSuccessfulCardCollection}
			/>
		case "cash_payment":
			return <CashPayment
				cashPaid={cashPaid}
				totalWithTax={chargedTotal}
				setPageState={setPageState}
			/>
		case "complete":
			return <Complete />;
		default:
			return <AwaitingAction
				handleCancel={handleCancel}
				totalWithTax={displayTotal}
				handleCashAmountPicker={handleCashAmountPicker}
				handleCardAmountPicker={handleCardAmountPicker}
				handleAmountSelected={handleAmountSelected}
				selectedPaymentMethod={selectedPaymentMethod}
				cardIntentLoading={cardIntentLoading}
				handlePayLater={handlePayLater}
				pageState={pageState}
				stillOwed={stillOwed}
			/>


	}
}
