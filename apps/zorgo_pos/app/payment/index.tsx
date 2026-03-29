// payment/index.ts for the pos

import "../../global.css";
import {
	ActivityIndicator,
	Alert,
	Animated,
	Keyboard,
} from "react-native";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import useCartStore from "@zorgo/universal/store/CartStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import type { Order } from "@zorgo/universal";
import { calculateOrderTotal } from "@zorgo/universal/utils/priceUtils";
import StripeStore from "@zorgo/native/store/StripeStore";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";
import BackButton from "../components/BackButton";
import { PrinterStore } from "@zorgo/native/store";
import { API_BASE_URL } from "@zorgo/universal/constants";
import useSessionStore from "@zorgo/native/store/SessionStore";
import useCashStore from "@zorgo/native/store/CashStore";
import Complete from "./_components/Complete";
import PartialCashPending from "./_components/PartialCashPending";
import CashPayment from "./_components/CashPayment";
import CollectingPayment from "./_components/CollectingPayment";
import NoOrder from "./_components/NoOrder";
import SplitTypeSelector from "./_components/SplitTypeSelector";
import { SplitLeg } from "./_components/SplitTypeSelector";
import Loading from "./_components/Loading";
import SplitLegPayment from "./_components/SplitLegPayment";
import AwaitingAction from "./_components/AwaitingAction";
import { Charge } from "@zorgo/universal";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

type PaymentState =
	| "awaiting_action"
	| "choose_cash_amount"
	| "tip_selection"
	| "collecting_payment"
	| "cash_payment"
	| "complete"
	| "choose_split_type"
	| "split_leg_payment"
	| "partial_cash_pending"
	| "no_order"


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
	const [cardClientSecret, setCardClientSecret] = useState<string | null>(null);
	const [splitCardClientSecret, setSplitCardClientSecret] = useState<string | null>(null);
	const [cardIntentLoading, setCardIntentLoading] = useState(false);
	const [splitCardIntentLoading, setSplitCardIntentLoading] = useState(false);

	const [totalCashCollected, setTotalCashCollected] = useState(0);
	// Split state
	const [splitLegs, setSplitLegs] = useState<SplitLeg[]>([]);
	const [splitLegIndex, setSplitLegIndex] = useState(0);
	const [splitCashPaid, setSplitCashPaid] = useState<number | null>(null);

	const currentLeg = splitLegs[splitLegIndex] ?? null;

	const orders = useOrderStore((state) => state.orders);
	const orderFromStore = orderId
		? orders.find((o) => o.order_id === orderId)
		: undefined;

	const [fetchedOrder, setFetchedOrder] = useState<Order | undefined>();
	const [orderHydrateDone, setOrderHydrateDone] = useState(false);

	const [stillOwed, setStillOwed] = useState(0);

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

	// Pre-tax amount already collected via successful charges.
	// Mirrors create-payment-intent.ts: amountPaid = sum(charge_status===1 charge.subtotal)
	const paidSubtotal = useMemo(
		() =>
			(order?.charges ?? [])
				.filter((c) => c.charge_status === 1)
				.reduce((sum, c) => sum + (c.subtotal || 0), 0),
		[order],
	);

	// Remaining pre-tax amount (before promotion discount). For unpaid orders this equals fullOrderSubtotal.
	const remainingSubtotal = Math.max(0, fullOrderSubtotal - paidSubtotal);


	const taxRate = 0.06;
	const tax = Math.round(remainingSubtotal * taxRate);
	const totalWithTax = remainingSubtotal + tax;
	const totalWithTip = totalWithTax + selectedTip;

	// When a partial cash payment has been made in this session, derive the
	// display total from stillOwed (server-authoritative remaining subtotal)
	// rather than totalWithTax (which is based on in-memory order charges and
	// won't reflect cash charges until the order is re-fetched).

	const displayTotal = stillOwed > 0 ? stillOwed : totalWithTax;

	const [pageState, setPageState] = useState<PaymentState>("awaiting_action");


	// ── Handlers ─────────────────────────────────────────────────────────────
	const handleCancel = useCallback(() => {
		setCardClientSecret(null);
		setSplitCardClientSecret(null);
		setPageState("awaiting_action"); // was: routing to "tip_selection" (ghost state)
	}, []);

	const handleCardPayment = useCallback(async () => {
		if (!orderId) {
			setPageState("no_order");
			return;
		}
		setCardIntentLoading(true);
		setCardClientSecret(null);
		try {
			const secret = await StripeStore.getState().getOrderPaymentIntent(
				orderId,
				selectedTip,
			);
			if (!secret) {
				throw new Error("No payment intent returned from server.");
			}
			setCardClientSecret(secret);
			setPageState("collecting_payment");
		} catch (err) {
			const message =
				err instanceof Error ? err.message : "Could not start card payment.";
			Alert.alert("Card payment", message);
			setCardClientSecret(null);
		} finally {
			setCardIntentLoading(false);
		}
	}, [orderId, selectedTip]);

	const handlePayLater = useCallback(() => {
		useCartStore.getState().resetOrder();
		router.replace("/menu");
	}, [router]);


	const handleCashPayment = async (amountPaid: number) => {
		try {
			const headers = await useSessionStore.getState().getAuthHeaders();
			const effectiveRemaining = stillOwed > 0
				? Math.round(stillOwed / 1.06)  // strip tax back out
				: remainingSubtotal;
			const chargeAmount = Math.min(amountPaid, effectiveRemaining);


			const res = await fetch(`${API_BASE_URL}/cash-charge`, {
				method: "POST",
				headers,
				body: JSON.stringify({
					orderId,
					amount: chargeAmount,
					sessionId: useCashStore.getState().activeSessionId,
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error("Failed to charge cash");

			setCashPaid(amountPaid);
			PrinterStore.getState().openRegister();
			useCashStore.getState().appendCharge(data.charge as Charge);

			const newTotal = totalCashCollected + chargeAmount;
			setTotalCashCollected(newTotal);
			// Use the server-returned remaining balance as the source of truth so
			// that stillOwed always reflects the actual DB state, not stale local math.
			const remaining = typeof data.remainingBalance === "number"
				? data.remainingBalance
				: remainingSubtotal - newTotal;
			const remainingWithTax = remaining + Math.round(remaining * taxRate);
			setStillOwed(remainingWithTax);

			if (remaining > 0) {
				setPageState("partial_cash_pending");
			} else {
				setPageState("cash_payment");
			}
		} catch (error) {
			console.error("Failed to charge cash:", error);
		}
	};

	const handleSplitPayment = () => {
		setPageState("choose_split_type");
	};

	const handleSplitConfirmed = (legs: SplitLeg[]) => {
		setSplitCardClientSecret(null);
		setSplitLegs(legs);
		setSplitLegIndex(0);
		setSplitCashPaid(null);
		setPageState("split_leg_payment");
	};

	const advanceSplitLeg = () => {
		const next = splitLegIndex + 1;
		setSplitCardClientSecret(null);
		if (next >= splitLegs.length) {
			setPageState("complete");

		} else {
			setSplitLegIndex(next);
			setSplitCashPaid(null);
		}
	};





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
				totalWithTip={totalWithTip}
				selectedTip={selectedTip}
				handleCancel={handleCancel}
				setCardClientSecret={setCardClientSecret}
				setPageState={setPageState} />
		case "cash_payment":
			return <CashPayment
				cashPaid={cashPaid}
				totalWithTax={displayTotal}
				setPageState={setPageState}
			/>
		case "partial_cash_pending":
			return <PartialCashPending
				stillOwed={stillOwed}
				setPageState={setPageState}
				handleCardPayment={handleCardPayment}
				handleSplitPayment={handleSplitPayment}
				cardIntentLoading={cardIntentLoading}
				handlePayLater={handlePayLater}
			/>
		case "choose_split_type":
			return (
				<SafeAreaProvider className="flex-1" style={{ backgroundColor: "#32323C" }}>
					<BackButton onPress={() => setPageState("awaiting_action")} />
					<SplitTypeSelector total={totalWithTax} onConfirm={handleSplitConfirmed} />
				</SafeAreaProvider>
			);

		case "split_leg_payment": return <SplitLegPayment
			splitLegs={splitLegs}
			splitLegIndex={splitLegIndex}
			splitCashPaid={splitCashPaid}
			currentLeg={currentLeg}
			orderId={orderId}
			setSplitLegs={setSplitLegs}
			setSplitLegIndex={setSplitLegIndex}
			setSplitCashPaid={setSplitCashPaid}
			setSplitCardClientSecret={setSplitCardClientSecret}
			setSplitCardIntentLoading={setSplitCardIntentLoading}
			advanceSplitLeg={advanceSplitLeg}
			handleSplitCashPayment={handleCashPayment}
			splitCardClientSecret={splitCardClientSecret}
			splitCardIntentLoading={splitCardIntentLoading}
			setPageState={setPageState}
		/>
		case "complete":
			return <Complete />;
		default:
			return <AwaitingAction
				handleCancel={handleCancel}
				totalWithTax={displayTotal}
				handleCashPayment={handleCashPayment}
				handleCardPayment={handleCardPayment}
				handleSplitPayment={handleSplitPayment}
				cardIntentLoading={cardIntentLoading}
				handlePayLater={handlePayLater}
				setPageState={setPageState}
				pageState={pageState}
				stillOwed={stillOwed}
			/>


	}
}
