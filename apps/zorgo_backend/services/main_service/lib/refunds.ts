import Stripe from "stripe";
import { supabase } from "./clients";
import { fetchOrder } from "./orders";
import { getStripeAccountIdForLocation, updateOrderStatusRefund } from "./utils";
import { getSuccessfulCharges } from "@zorgo/universal/utils/priceUtils";
import { Order, Charge } from "@zorgo/universal";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

function applyRefundToChargeRecord(charge: any, refundAmount: number) {
	let remaining = refundAmount;
	let serviceFee = Number(charge.service_fee ?? 0);
	let deliveryFee = Number(charge.delivery_fee ?? 0);
	let tax = Number(charge.tax ?? 0);
	let subtotal = Number(charge.subtotal ?? 0);

	const feeRefund = Math.min(serviceFee, remaining);
	serviceFee -= feeRefund;
	remaining -= feeRefund;

	// Drains with the fees, ahead of tax/subtotal, matching the existing order.
	const deliveryRefund = Math.min(deliveryFee, remaining);
	deliveryFee -= deliveryRefund;
	remaining -= deliveryRefund;

	const taxRefund = Math.min(tax, remaining);
	tax -= taxRefund;
	remaining -= taxRefund;

	const subtotalRefund = Math.min(subtotal, remaining);
	subtotal -= subtotalRefund;

	return {
		service_fee: serviceFee,
		delivery_fee: deliveryFee,
		tax,
		subtotal,
		total: Math.max(0, Number(charge.total ?? 0) - refundAmount),
		refund_amount: Number(charge.refund_amount ?? 0) + refundAmount,
		charge_status:
			Math.max(
				0,
				Number(charge.total ?? 0) - Number(charge.tip ?? 0) - refundAmount,
			) <= 0
				? 3
				: 1,
	};
}

export async function refundChargeWithAmount(
	charge: Pick<Charge, "id" | "charge_id" | "order_id" | "total" | "tip" | "subtotal" | "tax" | "service_fee" | "delivery_fee" | "refund_amount" | "payment_method">,
	accountId: string,
	amount?: number,
): Promise<{
	success: true;
	refund: Stripe.Refund;
	refundedAmount: number;
	dbChargeStatus: number;
}> {
	if (!charge.charge_id) {
		throw new Error("Charge is missing its processor charge ID.");
	}
	if (charge.payment_method === "cash") {
		throw new Error("Cash charges must be refunded from the drawer, not Stripe.");
	}

	const maxRefundable = Math.max(
		0,
		Number(charge.total ?? 0) - Number(charge.tip ?? 0),
	);
	const refundAmount =
		amount == null ? maxRefundable : Math.min(Math.max(0, amount), maxRefundable);

	if (refundAmount <= 0) {
		throw new Error("No refundable amount remains on this charge.");
	}

	const refund = await stripe.refunds.create(
		{ charge: charge.charge_id, amount: refundAmount },
		{ stripeAccount: accountId },
	);

	if (charge.id) {
		const nextValues = applyRefundToChargeRecord(charge, refundAmount);
		const { error } = await supabase
			.from("charges")
			.update({
				...nextValues,
				refund_id: refund.id,
				refunded_at: new Date().toISOString(),
			})
			.eq("id", charge.id);
		if (error) throw error;
	}

	const dbChargeStatus =
		Math.max(0, Number(charge.total ?? 0) - Number(charge.tip ?? 0) - refundAmount) <= 0
			? 3
			: 1;

	return { success: true, refund, refundedAmount: refundAmount, dbChargeStatus };
}

export async function processCardRefund(
	order: Order,
	refundAmount: number,
): Promise<void> {
	let remaining = refundAmount;
	const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);
	const refundableCharges = getSuccessfulCharges(order.charges ?? [])
		.filter((charge) => charge.payment_method !== "cash" && !!charge.charge_id)
		.sort(
			(a, b) =>
				new Date(b.created_at ?? 0).getTime() -
				new Date(a.created_at ?? 0).getTime(),
		);

	for (const charge of refundableCharges) {
		if (remaining <= 0) break;
		const available = Math.max(0, Number(charge.total ?? 0) - Number(charge.tip ?? 0));
		if (available <= 0 || !charge.id || !charge.charge_id) continue;
		const amountForCharge = Math.min(available, remaining);
		await refundChargeWithAmount(charge, stripeAccountId, amountForCharge);
		remaining -= amountForCharge;
	}

	if (remaining > 0) {
		throw new Error("Unable to refund the full modified-order overpayment.");
	}
}

// Full refund of an order: refund every settled card charge, then mark the
// order refunded. Only ever reached from an explicit refund request — an
// integration echo never refunds. Does not push to Square; a caller that also
// needs Square retracted emits that separately.
export async function refundOrder(orderId: number): Promise<void> {
	const order = await fetchOrder(orderId);
	if (!order) throw new Error(`Order ${orderId} not found`);
	const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);
	await Promise.all(
		(order.charges ?? []).map((ch) => refundChargeWithAmount(ch, stripeAccountId)),
	);
	await updateOrderStatusRefund(orderId);
}
