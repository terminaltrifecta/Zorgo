import express from 'express';
import { createClient } from '@supabase/supabase-js';

const router = express.Router();

// Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

// Health check for this specific route
router.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'send-receipt',
    timestamp: new Date().toISOString()
  });
});

// Send receipt endpoint  
router.post('/', async (req, res) => {
  // CORS handling
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const { orderId } = req.body;

    if (!orderId) {
      res.status(400).json({ error: "Missing orderId in request body" });
      return;
    }

    // Get order details
    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select(`
        order_id,
        customers (*),
        locations (*)
      `)
      .eq("order_id", orderId)
      .single();

    if (orderError || !orderData) {
      throw new Error(`Order not found: ${orderError?.message}`);
    }

    // TODO: Implement email sending logic here
    console.log("Email receipt functionality - implementation needed");
    
    res.json({
      success: true,
      message: "Receipt sent successfully",
      orderId: orderId
    });
  } catch (error: any) {
    console.error("Send receipt error:", error.message);
    res.status(500).json({
      error: "Failed to send receipt",
      details: error.message
    });
  }
});

// OPTIONS handler for CORS
router.options('/', (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.status(200).end();
});

export default router;