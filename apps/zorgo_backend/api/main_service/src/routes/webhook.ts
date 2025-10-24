import express from "express";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
  getOrderFromRedis,
  processOrderToDatabase,
  sendOrderConfirmation,
} from "../../lib/utils";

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
  console.log("Charge succeeded:", event.id);

  try {
    const charge = event.data.object as Stripe.Charge;
    const paymentIntent = charge.payment_intent as string;

    // Extract redis key from payment intent metadata
    const pi = await stripe.paymentIntents.retrieve(paymentIntent, {
      stripeAccount: event.account,
    });
    const redisKey = pi.metadata.redis_key;

    if (!redisKey) {
      throw new Error("No redis_key found in payment intent metadata");
    }

    console.log(
      `[WEBHOOK] Processing charge success for redis key: ${redisKey}`
    );

    // 1. Retrieve order from Redis
    const order = await getOrderFromRedis(redisKey);
    if (!order) {
      throw new Error(`No order found for redis key: ${redisKey}`);
    }

    // 2. Process order to database
    const orderId = await processOrderToDatabase(order, supabase);
    console.log(`[WEBHOOK] Order processed to database with ID: ${orderId}`);

    // 3. Send order to kiosk
    const channel = supabase.channel(`location-${order.location_id}`);
    channel.subscribe();
    await channel.send({
      type: "broadcast",
      event: "new-order",
      payload: orderId,
    });

    // 4. Send confirmation email
    await sendOrderConfirmation(order, orderId);
    console.log(`[WEBHOOK] Confirmation email sent`);

    console.log(
      `[WEBHOOK] Successfully processed payment intent ${paymentIntent} for order ${orderId}`
    );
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
