import express from "express";
import Stripe from "stripe";

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// Health check for this specific route
router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "refund",
    timestamp: new Date().toISOString(),
  });
});

// Create refund endpoint
router.post("/", async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const { paymentIntentId, amount, reason } = req.body;

    if (!paymentIntentId) {
      res.status(400).json({ error: "Missing paymentIntentId in request body" });
      return;
    }

    console.log(`[REFUND] Processing refund for payment intent: ${paymentIntentId}`);

    // Get the payment intent to find the charge
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (!paymentIntent.charges.data.length) {
      res.status(400).json({ error: "No charges found for this payment intent" });
      return;
    }

    const chargeId = paymentIntent.charges.data[0].id;

    // Create refund
    const refundParams: Stripe.RefundCreateParams = {
      charge: chargeId,
      reason: reason || "requested_by_customer",
    };

    // Add amount if partial refund
    if (amount && amount < paymentIntent.amount) {
      refundParams.amount = amount;
    }

    const refund = await stripe.refunds.create(refundParams);

    console.log(`[REFUND] Refund created successfully: ${refund.id}`);

    res.json({
      success: true,
      refund: {
        id: refund.id,
        amount: refund.amount,
        status: refund.status,
        reason: refund.reason,
      },
    });

  } catch (error: any) {
    console.error("[REFUND] Error processing refund:", error.message);
    res.status(500).json({
      error: "Refund processing failed",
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