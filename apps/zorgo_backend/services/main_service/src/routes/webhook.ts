import { Hono } from "hono";
import Stripe from "stripe";
import { supabase, redis, resend } from "../../lib/clients";
import {
	updateChargeStatus,
	sendOrderConfirmation,
	updateOrderPaymentStatus,
	updateCharge,
} from "../../lib/utils";
import {
	CHARGE_STATUSES,
	getFranchiseForLocation,
	ORDER_STORE_CONSTANTS,
	getOrder,
} from "@zorgo/universal";
import { fetchOrder } from "../../lib/orders";
import {
	trackServerInteraction,
	sendCateringOrderEmails,
} from "@zorgo/backend";
import { notifyZorgoEvent } from "../../lib/notifyZorgoEvent";
import { deductInventoryForCompletedOrder } from "../inventory/deduction";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const endpointSecret = process.env.WEBHOOK_SECRET!;

// Raw body needed for Stripe signature verification — use arrayBuffer() not json()
app.post("/", async (c) => {
	const rawBody = await c.req.arrayBuffer();
	const sig = c.req.header("stripe-signature");
	let event: Stripe.Event;

	try {
		event = stripe.webhooks.constructEvent(Buffer.from(rawBody), sig as string, endpointSecret);
	} catch (err: any) {
		log.error({ err: err.message }, "Webhook signature verification failed");
		return c.json({ error: "Webhook signature verification failed" }, 400);
	}

	log.info({ eventType: event.type, eventId: event.id }, "Webhook received");

	switch (event.type) {
		case "charge.succeeded":
			await handleChargeSucceeded(event);
			break;
		case "setup_intent.succeeded":
			await handleSetupIntentSucceeded(event);
			break;
		case "payment_intent.created":
			break;
		default:
			log.info({ eventType: event.type }, "Unhandled webhook event type");
	}

	return c.json({ received: true, eventType: event.type });
});

async function handleChargeSucceeded(event: Stripe.Event) {
	const stripeCharge = event.data.object as Stripe.Charge;
	const paymentIntent = stripeCharge.payment_intent as string;

	const pi = await stripe.paymentIntents.retrieve(paymentIntent, {
		stripeAccount: event.account,
	});

	const orderId = Number(pi.metadata.order_id);
	const chargeId = Number(pi.metadata.charge_id);

	if (!orderId) throw new Error("Missing order_id in payment intent metadata");
	if (!chargeId) throw new Error("Missing pending_charge_id in payment intent metadata");

	log.info({ orderId, chargeId }, "[WEBHOOK] Processing charge");

	const { data: charge } = await supabase
		.from("charges")
		.select("*")
		.eq("id", chargeId)
		.single();

	if (charge?.charge_status === CHARGE_STATUSES.SUCCESS) {
		log.info({ chargeId, eventId: event.id }, "[WEBHOOK] Charge already processed, skipping");
		return;
	}

	await updateChargeStatus(chargeId, stripeCharge, CHARGE_STATUSES.SUCCESS);
	const orderStatus = await updateOrderPaymentStatus(orderId);

	const order = await fetchOrder(orderId);
	if (order && !order.is_catering) {
		await sendOrderConfirmation({ order, charge, orderId });
	}

	const { data: orderPlacedInteraction } = await supabase
		.from("interactions")
		.select("anonymous_id, customer_id, franchise_id, location_id")
		.eq("event_name", "order_placed")
		.eq("properties->content->>order_id", String(orderId))
		.order("timestamp", { ascending: false })
		.limit(1)
		.single();

	trackServerInteraction(
		supabase,
		"order_completed",
		"website",
		{
			order_id: orderId,
			customer_id: orderPlacedInteraction?.customer_id || undefined,
			anonymous_id: orderPlacedInteraction?.anonymous_id || undefined,
			payment_method: "card",
		},
		{
			anonymous_id: orderPlacedInteraction?.anonymous_id || undefined,
			customer_id: orderPlacedInteraction?.customer_id || undefined,
			franchise_id: orderPlacedInteraction?.franchise_id || undefined,
			location_id: orderPlacedInteraction?.location_id || undefined,
		},
	);

	if (orderPlacedInteraction?.franchise_id) {
		notifyZorgoEvent("order.completed", Number(orderPlacedInteraction.franchise_id), {
			order_id: orderId,
			payment_method: "card",
			customer_id: orderPlacedInteraction.customer_id || undefined,
			anonymous_id: orderPlacedInteraction.anonymous_id || undefined,
		});
	}

	if (orderStatus === ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID) {
		deductInventoryForCompletedOrder(orderId).catch((err) =>
			log.error(err, `[INVENTORY] Deduction failed for order ${orderId}`),
		);
	}
}

export async function handleSetupIntentSucceeded(event: Stripe.Event) {
	const setupIntent = event.data.object as Stripe.SetupIntent;
	const orderId = Number(setupIntent.metadata?.order_id);
	const chargeId = Number(setupIntent.metadata?.charge_id);

	if (!orderId || !chargeId) {
		log.warn({ setupIntentId: setupIntent.id }, "[WEBHOOK] setup_intent.succeeded missing order_id/charge_id");
		return;
	}

	await updateCharge(chargeId, {
		charge_status: CHARGE_STATUSES.PAYMENT_QUEUED,
		setup_intent_id: setupIntent.id,
		stripe_payment_method_id: setupIntent.payment_method?.toString(),
	});

	const order = await fetchOrder(orderId);
	log.info({ orderId, orderFound: !!order, isCatering: order?.is_catering }, "[CATERING] fetchOrder result");

	if (order?.is_catering) {
		const franchise = await getFranchiseForLocation(order.location_id, supabase);
		log.info({ orderId, franchiseFound: !!franchise, locationId: order.location_id }, "[CATERING] getFranchiseForLocation result");

		if (!franchise) {
			log.error({ orderId: order.order_id, locationId: order.location_id }, "[CATERING] No franchise found, cannot send emails");
			return;
		}

		// fetchOrder omits item_components for selected items; getOrder populates them for the PDF/email breakdown
		getOrder(orderId, supabase).then((fullOrder) =>
			sendCateringOrderEmails(fullOrder ?? order, franchise, {
				redis,
				supabase,
				resend,
				siteUrl: process.env.ZORGO_SITE_URL!,
			})
		).catch((err) => log.error(err, "[sendCateringOrderEmails]"));
	}
}

export default app;
