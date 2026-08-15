import { useState, useEffect, useMemo } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import type { Order, Charge } from "@zorgo/universal";
import { ORDER_STORE_CONSTANTS } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import useCartStore from "@zorgo/universal/store/CartStore";
import { openConfirmationModal } from "../components/ModalMounter";
import useCashStore from "@zorgo/native/store/CashStore";
import StripeStore from "@zorgo/native/store/StripeStore";
import useDeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import type { PosDeviceSettings } from "@zorgo/universal/schemas/deviceSettingsSchemas";
import { openRegister, printCustomerBill, printCustomerReceipt } from "@zorgo/native/store/PrinterStore";
import { calculateCharges, getAmountAlreadyPaid } from "@zorgo/universal/utils/priceUtils";
import { withRetry } from "@zorgo/universal/utils/misc";
import { apiFetch } from "@zorgo/universal/utils/api";
import usePaymentViewStore from "../payment/store";

export type { PaymentStep } from "../payment/store";

export function usePaymentFlow(initialOrderId: number | null) {
	const router = useRouter();
	const activeSessionId = useCashStore((state) => state.activeSessionId);
	const selectedTip = useCartStore((state) => state.selectedTip) ?? 0;
	const cartOrder = useCartStore((state) => state.workingOrder);
	const selectedPromotion = useCartStore((state) => state.selectedPromotion);

	const flow = usePaymentViewStore((s) => s.flow);
	const balance = usePaymentViewStore((s) => s.balance);
	const setFlow = usePaymentViewStore((s) => s.setFlow);
	const setBalance = usePaymentViewStore((s) => s.setBalance);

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
	const [tipLoading, setTipLoading] = useState(false);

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
		delivery_fee: order?.delivery_fee ?? localCharge.delivery_fee,
		total:       order?.total       ?? localCharge.total,
	};

	useEffect(() => {
		if (orderId !== null) return;
		useOrderStore.getState().createPosOrder()
			.then((id) => setOrderId(id))
			.catch(() => setOrderCreationError(true));
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		if (!orderId) return;
		let cancelled = false;
		setFetchedOrder(undefined);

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

	// Server balance wins once it exists; the local estimate keeps the first render
	// instant while the order is still being created.
	const amountPaidTowardOrder =
		balance?.paid ?? getAmountAlreadyPaid(order?.charges ?? []);
	const remaining =
		balance?.remaining ?? Math.max(0, charge.total - amountPaidTowardOrder);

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
		usePaymentViewStore.getState().reset();
		useCartStore.getState().resetOrder();
		router.replace(afterOrderDestination === "menu" ? "/menu" : "/");
	};

	const settle = (paid: number, remainingAfter: number) => {
		setBalance({ total: charge.total, paid, remaining: remainingAfter });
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
			const displayAmount = chargeTotal ?? chargeAmount + tipCents;
			setFlow({
				step: "collecting",
				clientSecret,
				displayAmount,
				tipCents,
				remainingAfter: remainingBalance ?? 0,
			});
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
		const requested = Math.min(splitAmount ?? remaining, remaining);
		// A short tender applies only what was handed over; the rest stays owed.
		const applied = Math.min(requested, cashGiven);
		const change = Math.max(0, cashGiven - applied);
		const remainingAfter = remaining - applied;

		// Transition immediately — open register and move on without waiting for the
		// network. The API call runs in the background.
		openRegister();
		settle(amountPaidTowardOrder + applied, remainingAfter);
		setFlow({
			step: "outcome",
			outcome:
				change > 0
					? { kind: "change_due", change }
					: remainingAfter > 0
						? { kind: "balance_due" }
						: { kind: "paid" },
		});

		const capturedOrderId = orderId;
		const idempotencyKey = `cash_${capturedOrderId}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
		void withRetry(async () => {
			const res = await apiFetch(`/cash-charge`, {
				method: "POST",
				body: JSON.stringify({
					orderId: capturedOrderId,
					amount: requested,
					tenderedCents: cashGiven,
					sessionId: useCashStore.getState().activeSessionId,
					idempotencyKey,
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error ?? `Failed to charge cash: ${res.statusText}`);
			if (data.charge) useCashStore.getState().appendCharge(data.charge as Charge);
			settle(data.amountAlreadyPaid, data.remainingBalance);
		}).catch((err) => {
			console.error("Cash charge failed after retries:", err);
			Alert.alert(
				"Payment may not have saved",
				`Cash payment for order #${capturedOrderId} could not be recorded. Please verify manually.`,
			);
		});
	};

	const onCardSuccess = () => {
		const remainingAfter =
			flow.step === "collecting" ? flow.remainingAfter : 0;
		useCartStore.getState().setTip(0);
		settle(charge.total - remainingAfter, remainingAfter);
		setFlow({
			step: "outcome",
			outcome: remainingAfter > 0 ? { kind: "balance_due" } : { kind: "paid" },
		});
		void refreshOrder();
	};

	const onCardFailure = () => {
		useCartStore.getState().setTip(0);
		setFlow({
			step: "outcome",
			outcome: {
				kind: "declined",
				failure: StripeStore.getState().lastPaymentFailure,
			},
		});
	};

	// ── Outcome actions ──────────────────────────────────────────────────────

	const outcomeDone = () => {
		if (remaining > 0) setFlow({ step: "main" });
		else navigateHome();
	};

	const retryCard = () => {
		StripeStore.getState().clearPaymentFailure();
		setFlow({ step: "tip" });
	};

	const switchToCash = () => {
		StripeStore.getState().clearPaymentFailure();
		useCartStore.getState().setTip(0);
		setFlow({ step: "cash_tender" });
	};

	const backToOptions = () => {
		StripeStore.getState().clearPaymentFailure();
		setFlow({ step: "main" });
	};

	const printReceipt = () => {
		if (order) printCustomerReceipt(order);
	};

	const cancel = () => {
		useCartStore.getState().setTip(0);
		switch (flow.step) {
			case "main": {
				const { STAGING } = ORDER_STORE_CONSTANTS.ORDER_STATUS;
				const currentStatus = order?.order_status;
				if (currentStatus === undefined || currentStatus === STAGING) {
					usePaymentViewStore.getState().reset();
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
				setFlow({ step: "main" });
				break;
			case "tip":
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
		usePaymentViewStore.getState().reset();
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
		orderId,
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
		onCardFailure,
		outcomeDone,
		retryCard,
		switchToCash,
		backToOptions,
		printReceipt,
		cancel,
		payLater,
		printBill,
	};
}
