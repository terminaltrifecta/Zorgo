import Stripe from "stripe";
import { supabase } from "./clients";
import { getStripeAccountIdForLocation } from "./utils";
import {
	calculateApplicationFee,
	CHARGE_STATUSES,
	Order,
	ORDER_STORE_CONSTANTS,
	updateOrder,
} from "@zorgo/universal";
import { getBoss, MessagingQueues } from "@zorgo/backend/messaging";
import { createBackendLog, order as orderEvents } from "@zorgo/backend/log";

const backendEvent = createBackendLog("main_service");

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

/** Stripe's own reason for the failure, relayed so the caller can act on the specific decline. */
export type CateringChargeResult =
	| { paymentIntentId: string }
	| { error: string; code?: string; declineCode?: string };

export async function chargeCateringOrder(
	order: Order,
	franchiseId: number,
): Promise<CateringChargeResult> {
	const queuedCharge = order.charges.find(
		(c) => c.charge_status === CHARGE_STATUSES.PAYMENT_QUEUED,
	);

	if (
		!queuedCharge?.stripe_payment_method_id ||
		!queuedCharge?.stripe_customer_id ||
		!queuedCharge?.id
	) {
		return {
			error: "Catering order has no queued payment. Customer must complete checkout before confirming.",
			code: "no_queued_payment",
		};
	}

	const stripeAccountId = await getStripeAccountIdForLocation(
		order.location_id,
	);
	const applicationFeeAmount = calculateApplicationFee(
		queuedCharge.total,
		order.method_id,
		true,
	);

	let paymentIntent: Stripe.PaymentIntent;
	try {
		paymentIntent = await stripe.paymentIntents.create(
			{
				amount: Math.round(queuedCharge.total),
				currency: "usd",
				customer: queuedCharge.stripe_customer_id,
				payment_method: queuedCharge.stripe_payment_method_id,
				off_session: true,
				confirm: true,
				application_fee_amount: applicationFeeAmount,
				metadata: {
					order_id: order.order_id.toString(),
					charge_id: queuedCharge.id.toString(),
				},
			},
			{ stripeAccount: stripeAccountId },
		);
	} catch (stripeErr: any) {
		// The charge stays PAYMENT_QUEUED: the saved card is untouched by a decline, and
		// burning it to FAILED would leave the order permanently unconfirmable.
		backendEvent.warn(orderEvents.catering.charge_failed, {
			orderId: order.order_id,
			franchiseId,
			locationId: Number(order.location_id),
			chargeId: queuedCharge.id,
		});

		return {
			error: `Payment failed: ${stripeErr.message}`,
			code: stripeErr.code,
			declineCode: stripeErr.decline_code,
		};
	}

	// Immediately move charge out of PAYMENT_QUEUED so a re-entrant confirm call
	// (e.g. duplicate email link, slow webhook) finds no queued charge to re-charge.
	await supabase
		.from("charges")
		.update({ charge_status: CHARGE_STATUSES.PENDING })
		.eq("id", queuedCharge.id)
		.throwOnError();

	await updateOrder(
		order.order_id,
		{ order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.CONFIRMED },
		supabase,
	);

	if (order.time_requested) {
		const boss = await getBoss();
		await boss.sendAfter(
			MessagingQueues.SCHEDULED_ORDER_TRANSITION,
			{ type: "confirmed_to_preparing", orderId: order.order_id },
			{},
			new Date(order.time_requested),
		);
	}

	// order.catering.confirmed is emitted by the callers — they know `via`, this doesn't.
	return { paymentIntentId: paymentIntent.id };
}
