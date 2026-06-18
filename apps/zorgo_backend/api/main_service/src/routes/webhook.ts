import express from "express";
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
	getOrder,
	ORDER_STORE_CONSTANTS,
} from "@zorgo/universal";
import {
	trackServerInteraction,
	sendCateringOrderEmails,
} from "@zorgo/backend";
import { notifyZorgoEvent } from "../../lib/notifyZorgoEvent";
import { deductInventoryForCompletedOrder } from "../inventory/deduction";

const router = express.Router();

// Stripe setup
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const endpointSecret = process.env.WEBHOOK_SECRET!;

// Health check for this specific route
router.get("/health", (req, res) => {
	res.json({
		status: "healthy",
		service: "webhook",
		timestamp: new Date().toISOString(),
	});
});

// Webhook handler for Stripe events
router.post("/", async (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader(
		"Access-Control-Allow-Headers",
		"Content-Type, Authorization, Stripe-Signature",
	);

	const rawBody = req.body;
	const sig = req.headers["stripe-signature"];
	let event: Stripe.Event;

	try {
		event = stripe.webhooks.constructEvent(
			rawBody,
			sig as string,
			endpointSecret,
		);
	} catch (err: any) {
		console.error("Webhook signature verification failed:", err.message);
		res.status(400).json({ error: "Webhook signature verification failed" });
		return;
	}

	console.log("Webhook received:", event.type, event.id);

	try {
		switch (event.type) {
			case "payment_intent.succeeded":
				// await handlePaymentIntentSucceeded(event);
				break;
			case "charge.succeeded":
				await handleChargeSucceeded(event);
				break;
			case "setup_intent.succeeded":
				await handleSetupIntentSucceeded(event);
				break;
			case "payment_intent.created":
				console.log("Payment intent created:", event.data.object.id);
				break;
			default:
				console.log(`Unhandled event type: ${event.type}`);
		}

		res.json({ received: true, eventType: event.type });
	} catch (error: any) {
		console.error("Webhook processing error:", error);
		res
			.status(500)
			.json({ error: "Webhook processing failed", details: error.message });
	}
});

// Webhook event handlers
async function handleChargeSucceeded(event: Stripe.Event) {
	console.log("Charge succeeded:", event.id);

	try {
		const stripeCharge = event.data.object as Stripe.Charge;
		const paymentIntent = stripeCharge.payment_intent as string;

		// Extract redis key from payment intent metadata
		const pi = await stripe.paymentIntents.retrieve(paymentIntent, {
			stripeAccount: event.account,
		});

		const orderId = Number(pi.metadata.order_id);
		const chargeId = Number(pi.metadata.charge_id);

		if (!orderId) {
			throw new Error("Missing order_id in payment intent metadata");
		}

		if (!chargeId) {
			throw new Error("Missing pending_charge_id in payment intent metadata");
		}

		console.log(
			`[WEBHOOK] Processing charge for order ${orderId}, charge ${chargeId}`,
		);

		// check if the charge is already processed
		const { data: charge } = await supabase
			.from("charges")
			.select("*")
			.eq("id", chargeId)
			.single();

		if (charge?.charge_status === CHARGE_STATUSES.SUCCESS) {
			console.log(
				`[WEBHOOK] Charge ${chargeId} already processed, skipping duplicate event ${event.id}`,
			);
			return;
		}

		// 1. Update the pending charge record with Stripe charge_id
		await updateChargeStatus(chargeId, stripeCharge, CHARGE_STATUSES.SUCCESS);

		// 2. Update order status based on total charges vs order total
		const orderStatus = await updateOrderPaymentStatus(orderId);

		// 3. Send confirmation email
		const order = await getOrder(orderId, supabase);
		if (order && !order.is_catering) {
			console.log("Sending order confirmation email for order", JSON.stringify(order, null, 2));
			await sendOrderConfirmation({ order, charge, orderId });
		}

		// 4. Track order completion for backstitching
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
			notifyZorgoEvent(
				"order.completed",
				Number(orderPlacedInteraction.franchise_id),
				{
					order_id: orderId,
					payment_method: "card",
					customer_id: orderPlacedInteraction.customer_id || undefined,
					anonymous_id: orderPlacedInteraction.anonymous_id || undefined,
				},
			);
		}

		if (orderStatus === ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID) {
			deductInventoryForCompletedOrder(orderId).catch((err) =>
				console.error(
					`[INVENTORY] Deduction failed for order ${orderId}:`,
					err,
				),
			);
		}
	} catch (error: any) {
		console.error(
			`[WEBHOOK] Error processing payment intent ${event.id}:`,
			error.message,
		);
		throw error; // Re-throw to trigger webhook retry
	}
}

async function handleSetupIntentSucceeded(event: Stripe.Event) {
	const setupIntent = event.data.object as Stripe.SetupIntent;
	const orderId = Number(setupIntent.metadata?.order_id);
	const chargeId = Number(setupIntent.metadata?.charge_id);

	if (!orderId || !chargeId) {
		console.warn(
			"[WEBHOOK] setup_intent.succeeded missing order_id/charge_id metadata",
			setupIntent.id,
		);
		return;
	}

	await updateCharge(chargeId, {
		charge_status: CHARGE_STATUSES.PAYMENT_QUEUED,
		setup_intent_id: setupIntent.id,
		stripe_payment_method_id: setupIntent.payment_method?.toString(),
	});

	console.log(
		`[CATERING] SetupIntent ${setupIntent.id} confirmed for order ${orderId}, charge ${chargeId} → payment_queued`,
	);

	const order = await getOrder(orderId, supabase);

	if (order?.is_catering) {
		const franchise = await getFranchiseForLocation(
			order.location_id,
			supabase,
		);

		if (!franchise) {
			// TODO: replace with a durable alert (e.g. PagerDuty, Slack) so the team
			// can manually resend. Returning without throwing keeps Stripe from retrying.
			console.error(
				`[CATERING] Cannot send catering emails for order ${order.order_id} — no franchise found for location ${order.location_id}`,
			);
			return;
		}

		sendCateringOrderEmails(order, franchise, {
			redis,
			supabase,
			resend,
			siteUrl: process.env.ZORGO_SITE_URL!,
		}).catch((err) => console.error("[sendCateringOrderEmails]", err.message));
	}

}

// OPTIONS handler for CORS
router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader(
		"Access-Control-Allow-Headers",
		"Content-Type, Authorization, Stripe-Signature",
	);
	res.status(200).end();
});

export default router;
