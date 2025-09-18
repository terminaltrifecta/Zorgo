import express from "express";
import { supabase } from "../../lib/clients";
import {
  createPaymentIntent,
  getStripeAccountIdForLocation,
  storeOrderInRedis,
  calculateOrderTotal,
} from "../../lib/utils";
import { Order } from "../../lib/types";

const router = express.Router();

// Health check for this specific route
router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "create-payment-intent",
    timestamp: new Date().toISOString(),
  });
});
<<<<<<< HEAD

=======
>>>>>>> amigos-to-transition
// Create payment intent endpoint
router.post("/", async (req: any, res: any) => {
  // Development CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {

    // Logging
    console.log("Received request body:", req.body);

    const { order }: { order: Order } = req.body;

    if (!order) {
      res.status(400).json({ error: "Missing order in request body" });
      return;
    }

    if (!order.location_id) {
      res.status(400).json({ error: "Missing location_id in order" });
      return;
    }

    if (!order.items || order.items.length === 0) {
      res.status(400).json({ error: "Order must contain items" });
      return;
    }

    try {
      // 1. Store order in Redis and get key
      const redisKey = await storeOrderInRedis(order);

      // 2. Calculate cart total from order items
      const amount = await calculateOrderTotal(order);
      console.log(
        `[PAYMENT] Calculated order total: $${amount / 100} (${amount} cents)`
      );

      // Validate amount
      if (amount <= 0) {
        res
          .status(400)
          .json({ error: "Order total must be greater than zero" });
        return;
      }

      // 3. Get Stripe account ID for the location
      const stripeAccountId = await getStripeAccountIdForLocation(
        order.location_id
      );

      // 4. Create payment intent with Redis key in metadata
      const paymentIntent = await createPaymentIntent(
        amount,
        redisKey,
<<<<<<< HEAD
        Number(order.location_id),
        Number(order.method_id),
=======
        order.location_id,
        order.method_id,
>>>>>>> amigos-to-transition
        stripeAccountId
      );

      res.json({
        clientSecret: paymentIntent.client_secret,
        amount: paymentIntent.amount,
        status: paymentIntent.status,
      });
    } catch (err: any) {
      console.error("Payment intent creation error:", err.message);
      res.status(500).json({ error: err.message });
    }
  } catch (error: any) {
    console.error("Payment intent creation error:", error);
    res.status(500).json({
      error: "Failed to create payment intent",
      details: error.message,
    });
  }
});

// OPTIONS handler for CORS
router.options("/", (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.status(200).end();
});

export default router;
<<<<<<< HEAD

=======
>>>>>>> amigos-to-transition
