import { useState, useEffect, useRef, useMemo } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import type { Order, Charge } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import useCartStore from "@zorgo/universal/store/CartStore";
import useCashStore from "@zorgo/native/store/CashStore";
import useSessionStore from "@zorgo/native/store/SessionStore";
import StripeStore from "@zorgo/native/store/StripeStore";
import { PrinterStore } from "@zorgo/native/store";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { API_BASE_URL } from "@zorgo/universal/constants";
import useCustomerDisplayStore from "../../store/CustomerDisplayStore";
import {
	calculateDiscountedOrderSubtotal,
	calculateOrderTotal,
} from "@zorgo/universal/utils/priceUtils";

export type PaymentStep =
	| { step: "main" }
	| { step: "split_amount" }
	| { step: "pick_payment_type"; splitAmount: number }
	| { step: "tip"; splitAmount?: number }
	| { step: "cash_tender"; splitAmount?: number }
	| {
			step: "collecting";
			clientSecret: string;
			displayAmount: number;
			tipCents: number;
	  }
	| { step: "change_due"; cashGiven: number; chargedAmount: number };

export function usePaymentFlow(orderId: number | undefined) {
	const router = useRouter();
	const activeSessionId = useCashStore((state) => state.activeSessionId);
	const selectedTip = useCartStore((state) => state.selectedTip) ?? 0;

	const [fetchedOrder, setFetchedOrder] = useState<Order | undefined>();
	const [orderReady, setOrderReady] = useState(false);
	const [flow, setFlow] = useState<PaymentStep>({ step: "main" });
	const [stillOwed, setStillOwed] = useState(0);
	const [tipLoading, setTipLoading] = useState(false);
	const pendingCardRemainingBalanceRef = useRef<number>(0);

	const orders = useOrderStore((state) => state.orders);
	const orderFromStore = orderId
		? orders.find((o) => o.order_id === orderId)
		: undefined;
	const order = fetchedOrder ?? orderFromStore;

	const subtotal = useMemo(
		() => (order ? calculateOrderTotal(order, selectedTip) : 0),
		[order, selectedTip],
	);

	// Order hydration
	useEffect(() => {
		if (!orderId) {
			setFetchedOrder(undefined);
			setOrderReady(false);
			return;
		}
		let cancelled = false;
		setFetchedOrder(undefined);

		// Unblock immediately if the store already has server-calculated totals
		const storeOrder = useOrderStore
			.getState()
			.orders.find((o) => o.order_id === orderId);
		if (storeOrder?.total != null) {
			setOrderReady(true);
		} else {
			setOrderReady(false);
		}

		// Always reconcile in the background to get charges and full nested data
		useOrderStore
			.getState()
			.buildOrderObjects([orderId])
			.then((rows) => {
				if (!cancelled) {
					setFetchedOrder(rows[0]);
					setOrderReady(true);
				}
			})
			.catch(() => {
				if (!cancelled) setFetchedOrder(undefined);
			});

		return () => {
			cancelled = true;
		};
	}, [orderId]);

	const amountPaidTowardOrder = useMemo(
		() =>
			(order?.charges ?? [])
				.filter((c) => c.charge_status === 1)
				.reduce((sum, c) => sum + ((c.total ?? 0) - (c.tip ?? 0)), 0),
		[order],
	);

	const remaining =
		stillOwed > 0
			? stillOwed
			: Math.max(0, (order?.total ?? 0) - amountPaidTowardOrder);

	// Customer display side-effects
	const setPaymentSummary = useCustomerDisplayStore((s) => s.setPaymentSummary);
	const setCashDue = useCustomerDisplayStore((s) => s.setCashDue);
	const setCashChange = useCustomerDisplayStore((s) => s.setCashChange);
	const setPartialPaid = useCustomerDisplayStore((s) => s.setPartialPaid);
	const resetCustomerDisplay = useCustomerDisplayStore((s) => s.reset);

	useEffect(() => {
		if (!orderReady || !order) return;
		if (flow.step === "change_due") {
			setCashChange(flow.cashGiven, flow.chargedAmount);
			return;
		}
		if (flow.step === "cash_tender") {
			setCashDue(remaining);
			return;
		}
		if (flow.step === "main" && stillOwed > 0) {
			setPartialPaid(Math.max(0, (order.total ?? 0) - stillOwed), stillOwed);
			return;
		}
		setPaymentSummary({
			subtotal: order.subtotal ?? 0,
			tax: order.tax ?? 0,
			serviceFee: order.service_fee ?? 0,
			discount: order.discount ?? 0,
			tip: selectedTip,
			total: order.total ?? 0,
		});
	}, [
		orderReady,
		order,
		flow,
		remaining,
		stillOwed,
		selectedTip,
		setCashChange,
		setCashDue,
		setPartialPaid,
		setPaymentSummary,
	]);

	useEffect(() => () => resetCustomerDisplay(), [resetCustomerDisplay]);

	// ── Internal helpers ─────────────────────────────────────────────────────

	const refreshOrder = async () => {
		if (!orderId) return;
		try {
			const rows = await useOrderStore.getState().buildOrderObjects([orderId]);
			setFetchedOrder(rows[0]);
		} catch {
			/* keep existing order on failure */
		}
	};

	const navigateHome = () => {
		useCartStore.getState().resetOrder();
		router.replace("/menu");
	};

	// ── Transitions ──────────────────────────────────────────────────────────

	const startCard = () => {
		useCartStore.getState().setTip(0);
		setFlow({ step: "tip" });
	};

	const startCash = () => {
		useCartStore.getState().setTip(0);
		setFlow({ step: "cash_tender" });
	};

	const startSplit = () => setFlow({ step: "split_amount" });

	const confirmSplitAmount = (amount: number) =>
		setFlow({ step: "pick_payment_type", splitAmount: amount });

	const confirmPaymentType = (method: "card" | "cash") => {
		const splitAmount =
			flow.step === "pick_payment_type" ? flow.splitAmount : undefined;
		if (method === "card") {
			useCartStore.getState().setTip(0);
			setFlow({ step: "tip", splitAmount });
		} else {
			setFlow({ step: "cash_tender", splitAmount });
		}
	};

	const confirmTip = async () => {
		if (!orderId) return;
		const tipCents = useCartStore.getState().selectedTip ?? 0;
		const splitAmount = flow.step === "tip" ? flow.splitAmount : undefined;
		const chargeAmount = splitAmount ?? remaining;
		setTipLoading(true);
		try {
			const { clientSecret, remainingBalance, chargeTotal } =
				await StripeStore.getState().getOrderPaymentIntent(
					orderId,
					tipCents,
					chargeAmount,
				);
			if (!clientSecret)
				throw new Error("No payment intent returned from server.");
			pendingCardRemainingBalanceRef.current = remainingBalance ?? 0;
			const displayAmount = chargeTotal ?? chargeAmount + tipCents;
			setFlow({ step: "collecting", clientSecret, displayAmount, tipCents });
		} catch (err) {
			const message =
				err instanceof Error ? err.message : "Could not start card payment.";
			Alert.alert("Card payment", message);
		} finally {
			setTipLoading(false);
		}
	};

	const confirmCashTender = async (cashGiven: number) => {
		if (!orderId) return;
		const splitAmount =
			flow.step === "cash_tender" ? flow.splitAmount : undefined;
		const chargeAmount = Math.min(splitAmount ?? remaining, remaining);
		try {
			const headers = await useSessionStore.getState().getAuthHeaders();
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
		if (!res.ok) {
			throw new Error(data.error ?? `Failed to charge cash: ${res.statusText}`);
		}
			
			useCashStore.getState().appendCharge(data.charge as Charge);
			// PrinterStore.getState().openRegister();
			const remBalance: number = data.remainingBalance ?? 0;
			if (remBalance > 0) setStillOwed(remBalance);
			if (cashGiven > chargeAmount) {
				setFlow({ step: "change_due", cashGiven, chargedAmount: chargeAmount });
			} else if (remBalance > 0) {
				setFlow({ step: "main" });
				void refreshOrder();
			} else {
				navigateHome();
			}
		} catch (error) {
			console.error("Failed to charge cash:", error);
			Alert.alert(
				"Payment failed",
				"Could not process cash payment. Please try again.",
			);
		}
	};

	const onCardSuccess = () => {
		const rem = pendingCardRemainingBalanceRef.current;
		pendingCardRemainingBalanceRef.current = 0;
		useCartStore.getState().setTip(0);
		if (rem > 0) {
			setStillOwed(rem);
			setFlow({ step: "main" });
			void refreshOrder();
		} else {
			navigateHome();
		}
	};

	const onChangeDueDone = () => {
		if (stillOwed > 0) {
			setFlow({ step: "main" });
			void refreshOrder();
		} else {
			navigateHome();
		}
	};

	const cancel = () => {
		useCartStore.getState().setTip(0);
		switch (flow.step) {
			case "main":
				router.back();
				break;
			case "collecting":
				pendingCardRemainingBalanceRef.current = 0;
				setFlow({ step: "main" });
				break;
			case "tip":
				setFlow(
					flow.splitAmount !== undefined
						? { step: "pick_payment_type", splitAmount: flow.splitAmount }
						: { step: "main" },
				);
				break;
			case "cash_tender":
				setFlow(
					flow.splitAmount !== undefined
						? { step: "pick_payment_type", splitAmount: flow.splitAmount }
						: { step: "main" },
				);
				break;
			case "pick_payment_type":
				setFlow({ step: "split_amount" });
				break;
			default:
				setFlow({ step: "main" });
		}
	};

	const payLater = () => {
		useCartStore.getState().resetOrder();
		router.replace("/");
	};

	const printBill = () => {
		if (!order) return;
		addToPrintQueue(order, true, { receiptType: "merchant" });
		router.replace("/menu");
	};

	return {
		order,
		orderReady,
		activeSessionId,
		flow,
		remaining,
		selectedTip,
		tipLoading,
		startCard,
		startCash,
		startSplit,
		confirmSplitAmount,
		confirmPaymentType,
		confirmCashTender,
		confirmTip,
		onCardSuccess,
		onChangeDueDone,
		cancel,
		payLater,
		printBill,
		subtotal,
	};
}
