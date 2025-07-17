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
    service: 'print-receipt',
    timestamp: new Date().toISOString()
  });
});

// Print receipt endpoint
router.post('/', async (req, res) => {
  // CORS handling
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const { locationId, orderId, is_supplier_order } = req.body as {
      locationId?: number | string;
      orderId?: number | string;
      is_supplier_order?: boolean;
    };

    // Validate payload
    if (!locationId || !orderId) {
      res.status(400).json({
        error: "locationId and orderId are required in the request body",
      });
      return;
    }

    // Ensure the order exists & belongs to the supplied location
    const { data: orderRecord, error: orderError } = await supabase
      .schema("staging")
      .from(is_supplier_order ? "supplier_orders" : "orders")
      .select(is_supplier_order ? "id, location_id" : "order_id, location_id")
      .eq(is_supplier_order ? "id" : "order_id", orderId)
      .eq("location_id", locationId)
      .maybeSingle();

    if (orderError) throw orderError;

    if (!orderRecord) {
      res.status(404).json({
        error: `${is_supplier_order ? "Supplier order" : "Order"} ${orderId} not found for location ${locationId}`,
      });
      return;
    }

    // Insert a new print request row
    const { data: printInsert, error: printInsertError } = await supabase
      .schema("staging")
      .from("print_requests")
      .insert([
        {
          location_id: Number(locationId),
          order_id: Number(orderId),
          status: "pending",
          is_supplier_order: !!is_supplier_order,
        },
      ])
      .select("id, created_at")
      .single();

    if (printInsertError) {
      throw printInsertError;
    }

    // Broadcast a realtime event so that tablets can react instantly
    try {
      const channel = supabase.channel(`print-${locationId}`);
      await channel.subscribe();
      await channel.send({
        type: "broadcast",
        event: "print-request",
        payload: {
          printRequestId: printInsert.id,
          locationId,
          orderId,
          is_supplier_order: !!is_supplier_order,
        },
      });
      // Leave channel
      await channel.unsubscribe();
    } catch (broadcastError) {
      console.warn("[print-receipt] broadcast failed", broadcastError);
      // Not fatal – the row insert is the source of truth
    }

    res.status(200).json({
      message: "Print request queued successfully",
      printRequest: printInsert,
      is_supplier_order: !!is_supplier_order,
    });
  } catch (err: any) {
    console.error("[print-receipt]", err.message || err);
    res
      .status(500)
      .json({ error: err.message || "Internal server error" });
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