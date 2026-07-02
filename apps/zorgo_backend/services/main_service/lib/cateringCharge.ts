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
import { notifyZorgoEvent } from "./notifyZorgoEvent";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function chargeCateringOrder(
	order: Order,
	franchiseId: number,
): Promise<{ paymentIntentId: string }> {
	const queuedCharge = order.charges.find(
		(c) => c.charge_status === CHARGE_STATUSES.PAYMENT_QUEUED,
	);

	if (
		!queuedCharge?.stripe_payment_method_id ||
		!queuedCharge?.stripe_customer_id ||
		!queuedCharge?.id
	) {
		throw new Error(
			"Catering order has no queued payment. Customer must complete checkout before confirming.",
		);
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
		await supabase
			.from("charges")
			.update({ charge_status: CHARGE_STATUSES.FAILED })
			.eq("id", queuedCharge.id)
			.throwOnError();

		notifyZorgoEvent(
			"catering_order.charge_failed",
			franchiseId,
			{
				order_id: order.order_id,
				location_id: order.location_id,
				franchise_id: franchiseId,
				charge_id: queuedCharge.id,
			},
			order.location_id,
		);

		throw new Error(`Payment failed: ${stripeErr.message}`);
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

	notifyZorgoEvent(
		"catering_order.confirmed",
		franchiseId,
		{
			order_id: order.order_id,
			location_id: order.location_id,
			franchise_id: franchiseId,
		},
		order.location_id,
	);

	return { paymentIntentId: paymentIntent.id };
}
