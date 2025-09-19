import express from "express";
import { processOrderToDatabase, sendOrderConfirmation } from "../../lib/utils";
import { supabase } from "../../lib/clients";

const router = express.Router();

// Health check for this specific route
router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "process-cash-payment",
    timestamp: new Date().toISOString(),
  });
});

// Process cash payment by directly calling processOrderToDatabase
router.post("/", async (req, res) => {
  try {
    const { order } = req.body;

    if (!order) {
      return res.status(400).json({
        error: "Missing order data",
        details: "Order object is required in request body",
      });
    }

    console.log("[CASH_PAYMENT] Processing cash payment order");

    // Process order to database (same function webhook uses)
    const orderId = await processOrderToDatabase(order, supabase);
    console.log(`[CASH_PAYMENT] Order processed with ID: ${orderId}`);

    // Send confirmation email
    await sendOrderConfirmation(order, orderId, supabase);
    console.log(`[CASH_PAYMENT] Confirmation email sent`);

    res.json({
      success: true,
      orderId: orderId,
      message: "Cash payment processed successfully",
    });
  } catch (error: any) {
    console.error("[CASH_PAYMENT] Error processing cash payment:", error);
    res.status(500).json({
      error: "Cash payment processing failed",
      details: error.message,
    });
  }
});

export default router;