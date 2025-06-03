import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-11-20.acacia",
});

const endpointSecret = process.env.WEBHOOK_SECRET!;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Enable CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Stripe-Signature"
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawBody = JSON.stringify(req.body);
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
    return res
      .status(400)
      .json({ error: "Webhook signature verification failed" });
  }

  console.log("Received webhook event:", event.type, event.id);

  try {
    switch (event.type) {
      case "payment_intent.succeeded":
        await handlePaymentIntentSucceeded(event);
        break;
      case "charge.succeeded":
        await handleChargeSucceeded(event);
        break;
      case "payment_intent.payment_failed":
        await handlePaymentIntentFailed(event);
        break;
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true, eventType: event.type });
  } catch (error: any) {
    console.error("Webhook processing error:", error);
    res.status(500).json({
      error: "Webhook processing failed",
      details: error.message,
    });
  }
}

async function handlePaymentIntentSucceeded(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent;

  console.log("Payment succeeded:", paymentIntent.id);
  console.log("Amount:", paymentIntent.amount);
  console.log("Customer:", paymentIntent.metadata?.customer_name);

  // Add your business logic here:
  // - Update order status in database
  // - Send confirmation emails
  // - Trigger fulfillment processes
  // - Update inventory
}

async function handleChargeSucceeded(event: Stripe.Event) {
  const charge = event.data.object as Stripe.Charge;

  console.log("Charge succeeded:", charge.id);
  console.log("Amount:", charge.amount);
  console.log("Customer:", charge.billing_details?.name);

  // Add your business logic here:
  // - Process successful payment
  // - Update order status
  // - Send receipts
}

async function handlePaymentIntentFailed(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent;

  console.log("Payment failed:", paymentIntent.id);
  console.log("Last error:", paymentIntent.last_payment_error?.message);

  // Add your business logic here:
  // - Update order status to failed
  // - Send failure notifications
  // - Log for analysis
}
