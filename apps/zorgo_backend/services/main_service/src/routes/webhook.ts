import { Hono } from "hono";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
	updateChargeStatus,
	updateOrderPaymentStatus,
	updateCharge,
} from "../../lib/utils";
import {
	CHARGE_STATUSES,
	getFranchiseForLocation,
	ORDER_STORE_CONSTANTS,
	updateOrder,
} from "@zorgo/universal";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { franchiseOfLocation } from "../../lib/locations";
import { deductInventoryForCompletedOrder } from "../inventory/deduction";
import { log, event as backendEvent } from "../server";
import { order as orderEvents } from "@zorgo/backend/log";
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
		case "payment_intent.payment_failed": {
			const pi = event.data.object as Stripe.PaymentIntent;
			await handlePaymentFailed(Number(pi.metadata?.charge_id), "payment_intent");
			break;
		}
		case "setup_intent.setup_failed": {
			const si = event.data.object as Stripe.SetupIntent;
			await handlePaymentFailed(Number(si.metadata?.charge_id), "setup_intent");
			break;
		}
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

	const { data: orderPlacedEvent } = await supabase
		.from("events")
		.select("anonymous_id, customer_id, franchise_id, location_id")
		.eq("event_name", "order.placed")
		.eq("payload->>orderId", String(orderId))
		.order("created_at", { ascending: false })
		.limit(1)
		.single();

	backendEvent.context({
		anonymous_id: orderPlacedEvent?.anonymous_id ?? null,
		customer_id: orderPlacedEvent?.customer_id ?? null,
		franchise_id: orderPlacedEvent?.franchise_id ?? null,
		location_id: orderPlacedEvent?.location_id ?? null,
	});
	const locationId = Number(orderPlacedEvent?.location_id ?? order?.location_id);
	const franchiseId = Number(orderPlacedEvent?.franchise_id) || (await franchiseOfLocation(locationId));

	if (franchiseId && locationId) {
		backendEvent.info(orderEvents.paid, { orderId, franchiseId, locationId, paymentMethod: "card" });
		backendEvent.info(orderEvents.completed, { orderId, franchiseId, locationId });
	} else {
		log.warn({ orderId }, "[WEBHOOK] No franchise/location for order; paid+completed not logged");
	}

	if (orderStatus === ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID) {
		deductInventoryForCompletedOrder(orderId).catch((err) =>
			log.error(err, `[INVENTORY] Deduction failed for order ${orderId}`),
		);
	}
}

/**
 * A card decline or failed SetupIntent left the charge row stuck at PENDING forever —
 * indistinguishable from "customer is still trying". Marking it FAILED gives the retry
 * (a fresh charge row from the next `/create-payment-intent` call) somewhere to point
 * back to, and makes the abandoned-attempt rate in the DB actually mean something.
 */
async function handlePaymentFailed(
	chargeId: number | undefined,
	kind: "payment_intent" | "setup_intent",
) {
	if (!chargeId) {
		log.warn({ kind }, "[WEBHOOK] failed event missing charge_id in metadata");
		return;
	}

	const { data: charge } = await supabase
		.from("charges")
		.select("charge_status")
		.eq("id", chargeId)
		.single();

	// Never clobber a charge a later, successful attempt already completed.
	if (charge?.charge_status === CHARGE_STATUSES.SUCCESS) return;

	await updateCharge(chargeId, { charge_status: CHARGE_STATUSES.FAILED });
	log.info({ chargeId, kind }, "[WEBHOOK] Marked charge failed");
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

		await updateOrder(
			orderId,
			{ order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.REQUESTED },
			supabase,
		);
		// The emails and texts hang off this event in agent_service's orderNotifications skill.
		backendEvent.info(orderEvents.catering.requested, {
			orderId,
			franchiseId: franchise.franchise_id,
			locationId: order.location_id,
		});
	}
}

export default app;
