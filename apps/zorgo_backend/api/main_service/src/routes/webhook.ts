import express from "express";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
  getOrderFromRedis,
  processOrderToDatabase,
  sendOrderConfirmation,
} from "../../lib/utils";
import { Order } from "@zorgo/shared";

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

    // 1. Retrieve order from Redis
    const order = await getOrderFromRedis(redisKey);
    if (!order) {
      throw new Error(`No order found for redis key: ${redisKey}`);
    }

    // 2. Process order to database
    const orderId = await processOrderToDatabase(order, supabase);

    console.log("Sending order to clients for order:", orderId, "location:", order.location_id);
    await sendOrderToClients(orderId, order.location_id);

    // 4. Send confirmation email
    // await sendOrderConfirmation(order, orderId);


  } catch (error: any) {
    console.error(
      `[WEBHOOK] Error processing payment intent ${event.id}:`,
      error.message
    );
    throw error; // Re-throw to trigger webhook retry
  }
}

async function sendOrderToClients(orderId: number, locationId: number) {
  let devices: { device_id: number; needs_order: boolean }[] = []; //devices to handle
  let attempts = 0; // send attempts
  const maxAttempts = 10;
  try {
    // get all active devices for order location
    const { data, error } = await supabase
      .from("devices")
      .select("device_id")
      .eq("location_id", locationId)
      .eq("active", true);

    if (error) {
      console.error("Error fetching devices:", error);
      return;
    }

    // make record of devices who need to recieve the order; pair device_id with boolean
    devices = data.map((device: any) => ({
      device_id: device.device_id,
      needs_order: true,
    }));

    if (data.length === 0) {
      throw new Error(`No active devices found for location: ${locationId}`);
    }

  }
  catch (error: any) {
    console.error("Error sending order to clients:", error);
    return;
  }
  // set up channel
  const channel = supabase.channel(`location-${locationId}`, {
    config: {
      broadcast: { self: false },
    }
  });

  console.log("channel health,", channel.state)

  // wait for channel to be subscribed
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
    }, 10000);

    channel.subscribe((status: any) => {
      console.log("Channel status:", status);
      if (status === "SUBSCRIBED") {
        clearTimeout(timeout);
        resolve();
      } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
        clearTimeout(timeout);
        reject(new Error(`Channel subscription failed with status: ${status}`));
      }
    });
  });


  // set up acknowledgement listener
  channel.on("broadcast", { event: "acknowledgement" }, ({ payload }: any) => {
    console.log("Acknowledgement received from device:", payload.deviceId);
    devices.forEach((device: { device_id: number; needs_order: boolean }) => {
      // check off client if they are part of the payload
      if (payload.deviceId === device.device_id) {
        device.needs_order = false;
        console.log("Device", payload.deviceId, "has acknowledged order", payload.orderId);
      }
    });
  });

  // give listener time to register
  await new Promise(resolve => setTimeout(resolve, 100));

  // loop to resend message until all clients have acknowledged

  while (devices.some((device: { device_id: number; needs_order: boolean }) => device.needs_order) && attempts < maxAttempts) {
    console.log(`Sending order (attempt ${attempts + 1}/${maxAttempts})...`);
    const sendStatus = await channel.send({
      type: "broadcast",
      event: "new-order",
      payload: orderId,
    });
    console.log("Send status:", sendStatus);

    await new Promise(resolve => setTimeout(resolve, 100 * Math.pow(2, attempts + 1)));
    attempts++;

    const pendingDevices = devices.filter(d => d.needs_order).map(d => d.device_id);
    if (pendingDevices.length > 0) {
      console.log(`Still waiting for acknowledgement from devices: ${pendingDevices.join(", ")}`);
    }
  }

  if (attempts >= maxAttempts) {
    console.error(`Failed to get acknowledgement from all devices after ${maxAttempts} attempts`);
    const unacknowledgedDevices = devices.filter(d => d.needs_order).map(d => d.device_id);
    console.error(`Unacknowledged devices: ${unacknowledgedDevices.join(", ")}`);
  } else {
    console.log(`Successfully sent order ${orderId} to all devices at location ${locationId}`);
  }



  await channel.unsubscribe();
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
