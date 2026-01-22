import express from "express";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
	sendOrderConfirmation,
	updateOrderPaymentStatus,
} from "../../lib/utils";
import { getOrder } from "@zorgo/universal";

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
		"Content-Type, Authorization, Stripe-Signature"
	);

	const rawBody = req.body;
	const sig = req.headers["stripe-signature"];
	let event: Stripe.Event;

	try {
		event = stripe.webhooks.constructEvent(
			rawBody,
			sig as string,
			endpointSecret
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
	console.log("[WEBHOOK] Charge succeeded:", event.id);

	try {
		const charge = event.data.object as Stripe.Charge;
		const paymentIntent = charge.payment_intent as string;

		// Retrieve payment intent metadata
		const pi = await stripe.paymentIntents.retrieve(paymentIntent, {
			stripeAccount: event.account,
		});

		const orderId = pi.metadata.order_id;
		const pendingChargeId = pi.metadata.pending_charge_id;

		if (!orderId) {
			throw new Error("Missing order_id in payment intent metadata");
		}

		if (!pendingChargeId) {
			throw new Error("Missing pending_charge_id in payment intent metadata");
		}

		console.log(`[WEBHOOK] Processing charge for order ${orderId}, pending charge ${pendingChargeId}`);

		// 1. Update the pending charge record with Stripe charge_id
		const { error: updateError } = await supabase
			.from("charges")
			.update({ charge_id: charge.id })
			.eq("id", Number(pendingChargeId));

		if (updateError) {
			console.error("[WEBHOOK] Failed to update pending charge:", updateError);
			throw new Error(`Failed to update charge record: ${updateError.message}`);
		}

		console.log(`[WEBHOOK] Updated charge ${pendingChargeId} with Stripe charge_id: ${charge.id}`);

		// 2. Update order status based on total charges vs order total
		await updateOrderPaymentStatus(Number(orderId));

		// 3. Send confirmation email
		const order = await getOrder(Number(orderId), supabase);
		if (order) {
			await sendOrderConfirmation(order, Number(orderId));
		}
	} catch (error: any) {
		console.error(
			`[WEBHOOK] Error processing payment intent ${event.id}:`,
			error.message
		);
		throw error; // Re-throw to trigger webhook retry
	}
}

// OPTIONS handler for CORS
router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader(
		"Access-Control-Allow-Headers",
		"Content-Type, Authorization, Stripe-Signature"
	);
	res.status(200).end();
});

export default router;
