import express from "express";
import { supabase } from "../../lib/clients";
import {
  createPaymentIntent,
  getStripeAccountIdForLocation,
  storeOrderInRedis,
} from "../../lib/utils";
import { Order } from "../../lib/types";

const router = express.Router();

// Helper function to calculate order total
function calculateOrderTotal(order: Order): number {
  return order.items.reduce((total, item) => {
    // Base item price * quantity
    const itemTotal = item.price * item.quantity;

    // Add component costs
    const componentTotal = item.components.reduce((compSum, component) => {
      // Only charge for non-base components that have a price
      if (!component.is_base && component.price_per_serving) {
        return (
          compSum + component.price_per_serving * component.servings_per_item
        );
      }
      return compSum;
    }, 0);

    return total + itemTotal + componentTotal;
  }, 0);
}

// Health check for this specific route
router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "create-payment-intent",
    timestamp: new Date().toISOString(),
  });
});

// Create payment intent endpoint
router.post("/", async (req: any, res: any) => {
  // Development CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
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
      const amount = calculateOrderTotal(order);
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
        order.location_id,
        order.method_id,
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
