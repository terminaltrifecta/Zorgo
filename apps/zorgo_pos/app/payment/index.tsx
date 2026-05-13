// payment/index.ts for the pos

import "../../global.css";
import { Alert, View, Text, Pressable } from "react-native";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";

import useCartStore from "@zorgo/universal/store/CartStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import type { Order } from "@zorgo/universal";
import {
	calculateOrderTotal,
	calculatePromoDiscount,
} from "@zorgo/universal/utils/priceUtils";
import StripeStore from "@zorgo/native/store/StripeStore";
import { PrinterStore } from "@zorgo/native/store";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { API_BASE_URL } from "@zorgo/universal/constants";
import useSessionStore from "@zorgo/native/store/SessionStore";
import useCashStore from "@zorgo/native/store/CashStore";
import useCustomerDisplayStore from "../../store/CustomerDisplayStore";
import Complete from "./_components/Complete";
import CashPayment from "./_components/CashPayment";
import CollectingPayment from "./_components/CollectingPayment";
import NoOrder from "./_components/NoOrder";
import Loading from "./_components/Loading";
import AwaitingAction from "./_components/AwaitingAction";
import CardTipStep from "./_components/CardTipStep";
import { Charge } from "@zorgo/universal";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

type PaymentState =
	| "awaiting_action"
	| "tip_selection"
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

	/*
to anyone looking through this, there are a lot of
frontend math that are not actually used except for fallbacks
if the internet goes out. they will be removed once i know pos ordering is stable
	*/

	const orderId = parseOrderIdParam(params.orderId);

	const activeSessionId = useCashStore((state) => state.activeSessionId);

	const selectedTip = useCartStore((state) => state.selectedTip) || 0;
	const selectedPromotion = useCartStore((state) => state.selectedPromotion);
	const [cashPaid, setCashPaid] = useState<number | null>(null);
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
	const pendingCardRemainingBalanceRef = useRef<number | null>(null);
	const [cardCollectionDisplayCents, setCardCollectionDisplayCents] = useState<
		number | null
	>(null);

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
	const localFallbackDiscount = useMemo(() => {
		if (!order) return 0;

		if (selectedPromotion) {
			try {
				return calculatePromoDiscount(
					selectedPromotion,
					{
						...order,
						method_id: order.method_id ?? 3,
						location_id: order.location_id,
						items: order.items ?? [],
					},
					new Date(),
				);
			} catch {
				return 0;
			}
		}

		return (order.items ?? []).reduce(
			(sum, item) => sum + (item.discount_amount ?? 0),
			0,
		);
	}, [order, selectedPromotion]);
	const fallbackOrderDiscount =
		typeof order?.discount === "number"
			? order.discount
			: localFallbackDiscount;
	const discountedFallbackSubtotal = Math.max(
		0,
		fullOrderSubtotal - fallbackOrderDiscount,
	);
	const fallbackOrderTax = typeof order?.tax === "number"
		? order.tax
		: Math.round(discountedFallbackSubtotal * taxRate);
	const fallbackOrderServiceFee =
		order?.service_fee ?? Math.floor(discountedFallbackSubtotal * 0.04);
	const fallbackOrderTotal = Math.max(
		0,
		discountedFallbackSubtotal + fallbackOrderTax + fallbackOrderServiceFee,
	);
	const fullOrderBalance = typeof order?.total === "number"
		? order.total
		: fallbackOrderTotal;
	const totalWithTax = Math.max(0, fullOrderBalance - amountPaidTowardOrder);
	const totalWithTip = totalWithTax + selectedTip;


	const displayTotal = stillOwed > 0 ? stillOwed : totalWithTax;

	const displayTotalWithTip = displayTotal + selectedTip;

	const [pageState, setPageState] = useState<PaymentState>("awaiting_action");
	const setPaymentSummary = useCustomerDisplayStore((state) => state.setPaymentSummary);
	const setCashDue = useCustomerDisplayStore((state) => state.setCashDue);
	const setCashChange = useCustomerDisplayStore((state) => state.setCashChange);
	const setPartialPaid = useCustomerDisplayStore((state) => state.setPartialPaid);
	const resetCustomerDisplay = useCustomerDisplayStore((state) => state.reset);

	useEffect(() => {
		if (!orderHydrateDone || !order) return;

		if (pageState === "cash_payment" && cashPaid !== null) {
			setCashChange(cashPaid, chargedTotal);
			return;
		}

		if (pageState === "choose_amount" && selectedPaymentMethod === "cash") {
			setCashDue(displayTotal);
			return;
		}

		if (stillOwed > 0 && pageState === "awaiting_action") {
			setPartialPaid(Math.max(0, fullOrderBalance - stillOwed), stillOwed);
			return;
		}

		setPaymentSummary({
			subtotal: fullOrderSubtotal,
			tax: fallbackOrderTax,
			serviceFee: fallbackOrderServiceFee,
			discount: fallbackOrderDiscount,
			tip: selectedTip,
			total: fullOrderBalance,
		});
	}, [
		orderHydrateDone,
		order,
		pageState,
		cashPaid,
		chargedTotal,
		selectedPaymentMethod,
		displayTotal,
		stillOwed,
		fullOrderBalance,
		fullOrderSubtotal,
		fallbackOrderTax,
		fallbackOrderServiceFee,
		fallbackOrderDiscount,
		selectedTip,
		setCashChange,
		setCashDue,
		setPartialPaid,
		setPaymentSummary,
	]);

	useEffect(() => {
		return () => {
			resetCustomerDisplay();
		};
	}, [resetCustomerDisplay]);


	// ── Handlers ─────────────────────────────────────────────────────────────
	const handleCancel = useCallback(() => {
		useCartStore.getState().setTip(0);
		setCardClientSecret(null);
		pendingCardRemainingBalanceRef.current = null;
		setCardCollectionDisplayCents(null);
		setSelectedPaymentMethod(null);
		if (pageState === "awaiting_action") {
			router.back();
		} else {
			setPageState("awaiting_action");
		}
	}, [pageState, router]);

	const handleCashAmountPicker = useCallback(() => {
		setSelectedPaymentMethod("cash");
		setPageState("choose_amount");
	}, []);

	const handleCardAmountPicker = useCallback(() => {
		useCartStore.getState().setTip(0);
		setSelectedPaymentMethod("card");
		setPageState("tip_selection");
	}, []);

	const handleContinueFromCardTip = useCallback(() => {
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
			useCartStore.getState().setTip(0);
			setPageState("awaiting_action");
			void refreshOrderFromServer();
		} else {
			setPageState("complete");
			void refreshOrderFromServer();
		}
	}, [refreshOrderFromServer]);

	const handlePayLater = useCallback(() => {
		useCartStore.getState().resetOrder();
		router.replace("/");
	}, [router]);

	const handlePrintBill = useCallback(() => {
		if (!order) return;
		addToPrintQueue(order, true, { receiptType: "merchant" });
		router.replace("/menu");
	}, [order, router]);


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

	// Transactions are not permitted until the drawer has been opened and the
	// register counted for the day. CashStore.initialize fetches any existing
	// open session from the DB, so this check is reliable once hydration is done.
	if (!activeSessionId) {
		return (
			<View className="flex-1 items-center justify-center bg-darkerBg p-8">
				<Text className="text-white text-[26px] font-bold mb-3 text-center">Drawer Not Open</Text>
				<Text className="text-white/50 text-base text-center mb-8 leading-6">
					Open and count the cash drawer before processing any transactions.
				</Text>
				<Pressable
					className="bg-lighterBg border-2 border-faintWhite rounded-xl px-6 py-3 active:opacity-70"
					onPress={() => router.replace("/settings")}
				>
					<Text className="text-white text-base font-semibold">
						Go to Settings → Cash Management
					</Text>
				</Pressable>
			</View>
		);
	}

	switch (pageState) {
		case "tip_selection":
			return (
				<CardTipStep
					subtotalCents={displayTotal}
					onBack={handleCancel}
					onContinue={handleContinueFromCardTip}
				/>
			);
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
			return <Complete
				currentOrder={order}
			/>;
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
				onPrintBill={handlePrintBill}
				pageState={pageState}
				stillOwed={stillOwed}
			/>


	}
}

