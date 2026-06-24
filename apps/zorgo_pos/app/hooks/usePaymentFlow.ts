import { useState, useEffect, useRef, useMemo } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import type { Order, Charge } from "@zorgo/universal";
import { ORDER_STORE_CONSTANTS } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import useCartStore from "@zorgo/universal/store/CartStore";
import { openConfirmationModal } from "../components/ModalMounter";
import useCashStore from "@zorgo/native/store/CashStore";
import useSessionStore from "@zorgo/native/store/SessionStore";
import StripeStore from "@zorgo/native/store/StripeStore";
import useDeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import type { PosDeviceSettings } from "@zorgo/universal/schemas/deviceSettingsSchemas";
import { openRegister, printCustomerBill } from "@zorgo/native/store/PrinterStore";
import { API_BASE_URL } from "@zorgo/universal/constants";
import { calculateCharges } from "@zorgo/universal/utils/priceUtils";
import { withRetry } from "@zorgo/universal/utils/misc";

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

export function usePaymentFlow(initialOrderId: number | null) {
	const router = useRouter();
	const activeSessionId = useCashStore((state) => state.activeSessionId);
	const selectedTip = useCartStore((state) => state.selectedTip) ?? 0;
	const cartOrder = useCartStore((state) => state.workingOrder);
	const selectedPromotion = useCartStore((state) => state.selectedPromotion);

	const afterOrderDestination = useDeviceSettingsStore(
		(s) => (s.settings as PosDeviceSettings | null)?.afterOrderDestination,
	);

	const [orderId, setOrderId] = useState<number | null>(
		initialOrderId ??
		(useCartStore.getState().workingOrder.order_id > 0
			? useCartStore.getState().workingOrder.order_id
			: null),
	);
	const [fetchedOrder, setFetchedOrder] = useState<Order | undefined>();
	const [orderCreationError, setOrderCreationError] = useState(false);
	const [flow, setFlow] = useState<PaymentStep>({ step: "main" });
	const [stillOwed, setStillOwed] = useState(0);
	const [tipLoading, setTipLoading] = useState(false);
	const pendingCardRemainingBalanceRef = useRef<number>(0);

	const canPay = orderId !== null;

	const orders = useOrderStore((state) => state.orders);
	const orderFromStore = orderId
		? orders.find((o) => o.order_id === orderId)
		: undefined;
	const order = fetchedOrder ?? orderFromStore;

	// Local charge estimate — available immediately from CartStore, no network required
	const localCharge = useMemo(
		() => calculateCharges(cartOrder, selectedPromotion ?? undefined),
		[cartOrder, selectedPromotion],
	);

	// Merged charge: backend values when available, local estimates as fallback
	const charge: Charge = {
		subtotal:    order?.subtotal    ?? localCharge.subtotal,
		discount:    order?.discount    ?? localCharge.discount,
		tax:         order?.tax         ?? localCharge.tax,
		service_fee: order?.service_fee ?? localCharge.service_fee,
		total:       order?.total       ?? localCharge.total,
	};

	// Create a staging order on mount — skipped if we already have an ID from a
	// previous navigation (idempotent) or from an edit flow (initialOrderId).
	useEffect(() => {
		if (orderId !== null) return;
		useOrderStore.getState().createPosOrder()
			.then((id) => setOrderId(id))
			.catch(() => setOrderCreationError(true));
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	// Hydrate order from store / background fetch once orderId is known
	useEffect(() => {
		if (!orderId) return;
		let cancelled = false;
		setFetchedOrder(undefined);

		// Unblock immediately if the store already has server-calculated totals
		const storeOrder = useOrderStore
			.getState()
			.orders.find((o) => o.order_id === orderId);
		if (storeOrder?.total == null) {
			// will be set by buildOrderObjects below
		}

		// Always reconcile in the background to get charges and full nested data
		useOrderStore
			.getState()
			.buildOrderObjects([orderId])
			.then((rows) => {
				if (!cancelled) setFetchedOrder(rows[0]);
			})
			.catch(() => {
				/* keep local estimates on failure */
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
			: Math.max(0, charge.total - amountPaidTowardOrder);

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
		router.replace(afterOrderDestination === "menu" ? "/menu" : "/");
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

	const confirmCashTender = (cashGiven: number) => {
		if (!orderId) return;
		const splitAmount =
			flow.step === "cash_tender" ? flow.splitAmount : undefined;
		const chargeAmount = Math.min(splitAmount ?? remaining, remaining);
		const newRemaining = remaining - chargeAmount;

		// Transition immediately — open register and move to next screen without
		// waiting for the network. The API call runs in the background.
		openRegister();
		if (cashGiven > chargeAmount) {
			setFlow({ step: "change_due", cashGiven, chargedAmount: chargeAmount });
		} else if (newRemaining > 0) {
			setStillOwed(newRemaining);
			setFlow({ step: "main" });
		} else {
			navigateHome();
		}

		// Capture orderId before potential unmount (navigateHome replaces the screen)
		const capturedOrderId = orderId;
		void withRetry(async () => {
			const headers = await useSessionStore.getState().getAuthHeaders();
			const res = await fetch(`${API_BASE_URL}/cash-charge`, {
				method: "POST",
				headers,
				body: JSON.stringify({
					orderId: capturedOrderId,
					amount: chargeAmount,
					sessionId: useCashStore.getState().activeSessionId,
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error ?? `Failed to charge cash: ${res.statusText}`);
			useCashStore.getState().appendCharge(data.charge as Charge);
			if (newRemaining > 0) {
				const serverRemaining: number = data.remainingBalance ?? 0;
				if (serverRemaining !== newRemaining) setStillOwed(serverRemaining);
				void refreshOrder();
			}
		}).catch((err) => {
			console.error("Cash charge failed after retries:", err);
			Alert.alert(
				"Payment may not have saved",
				`Cash payment for order #${capturedOrderId} could not be recorded. Please verify manually.`,
			);
		});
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
			case "main": {
				const { STAGING } = ORDER_STORE_CONSTANTS.ORDER_STATUS;
				const currentStatus = order?.order_status;
				if (currentStatus === undefined || currentStatus === STAGING) {
					router.back();
				} else if (amountPaidTowardOrder === 0) {
					openConfirmationModal({
						header: "Cancel this order?",
						description: "The order has been sent to the kitchen. Cancelling will void it.",
						confirm: {
							variant: "destructive",
							text: "Cancel order",
							dismissMode: "close",
							handle: () => {
								void useOrderStore.getState().voidOrder(orderId!);
								navigateHome();
							},
						},
						reject: {
							text: "Keep paying",
							dismissMode: "close",
						},
					});
				} else {
					Alert.alert(
						"Payment in progress",
						"A partial payment has been collected on this order.",
						[{ text: "Dismiss", style: "cancel" }],
					);
				}
				break;
			}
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
		const capturedOrderId = orderId;
		useCartStore.getState().resetOrder();
		router.replace("/");

		if (capturedOrderId !== null) {
			const { STAGING } = ORDER_STORE_CONSTANTS.ORDER_STATUS;
			if (order?.order_status === STAGING || order?.order_status === undefined) {
				void withRetry(() =>
					useOrderStore.getState().confirmStagingOrder(capturedOrderId),
				).catch((err) => {
					console.error("Pay-later order confirmation failed after retries:", err);
					Alert.alert(
						"Order may not have saved",
						`Order #${capturedOrderId} could not be confirmed. Please verify manually.`,
					);
				});
			}
		}
	};

	const printBill = () => {
		if (!order) return;
		printCustomerBill(order);
		router.replace("/menu");
	};

	return {
		order,
		charge,
		canPay,
		orderCreationError,
		activeSessionId,
		flow,
		remaining,
		selectedTip,
		tipLoading,
		amountPaidTowardOrder,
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
	};
}
