import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
// Use built-in fetch for Node.js 18+
const fetch = globalThis.fetch;

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// Middleware
app.use(cors());
app.use(express.json());

// Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

// Interface for the new cart structure expected by staging
interface CartItemDataStaging {
  item_id: number;
  item_name: string;
  quantity: number;
  base_price: number; // Price in cents
  comments?: string;
  components: ComponentSelection[];
}

interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number; // Legacy quantity
  price: number; // Legacy price per serving in cents

  // New optional fields
  quantity_servings?: number;
  price_per_serving_at_order?: number;
  is_base_component?: boolean;
  upcharge_price?: number;
}

interface CartDataStaging {
  items: CartItemDataStaging[];
}

// Utility functions - keeping identical to original Vercel version
async function validatePromoCodeStaging(
  supabase: any,
  promoCode: string,
  franchiseId: number,
  locationId?: number,
  itemIds?: number[]
): Promise<any> {
  if (!promoCode) {
    return { valid: false, promotion: undefined };
  }

  const currentDate = new Date().toISOString();

  const { data: promo, error } = await supabase
    .from("promotions")
    .select("*")
    .eq("name", promoCode)
    .eq("franchise_id", franchiseId)
    .lte("start_date", currentDate)
    .gte("end_date", currentDate)
    .order("start_date", { ascending: false })
    .limit(1)
    .single();

  if (error || !promo) {
    return {
      valid: false,
      message: error?.message || "Invalid or expired promo code.",
    };
  }

  if (promo.location_id && promo.location_id !== locationId) {
    return {
      valid: false,
      message: "This promo code is not valid at this location.",
    };
  }
  if (promo.item_id && (!itemIds || !itemIds.includes(promo.item_id))) {
    return {
      valid: false,
      message: "This promo code does not apply to the selected items.",
    };
  }
  if (!promo.promotion_type_id || promo.discount_value <= 0) {
    return { valid: false, message: "Invalid promotion details." };
  }

  return {
    valid: true,
    message: "Promo code applied successfully!",
    promotion: promo,
  };
}

async function calculateCartPriceStaging(
  supabase: any,
  cart: CartDataStaging,
  franchiseId: number,
  promoCode?: string
): Promise<number> {
  let amount = 0; // Base amount in cents
  try {
    // 1. Calculate cart total using the component-based structure
    for (const item of cart.items) {
      // Item base price is already in cents
      amount += item.quantity * item.base_price;

      // Add component prices (already in cents)
      for (const component of item.components) {
        if (!component.is_base_component) {
          const modPrice = component.upcharge_price
            ? component.upcharge_price + component.price // add upcharge to base price
            : component.price; // use base price
          amount += component.quantity * modPrice;
        }
      }
    }

    // 2. Apply promotion if promoCode is provided
    let discount = 0;
    if (promoCode) {
      // Fetch the promotion record from the promotions table
      const { valid, promotion, message } = await validatePromoCodeStaging(
        supabase,
        promoCode,
        franchiseId
      );

      if (!valid) {
        console.error("Error fetching promotion:", message);
      } else if (promotion) {
        // Validate the promotion's eligibility (date check, etc.)
        if (promotion.promotion_type_id === 1) {
          //percentage
          discount = amount * (promotion.discount_value / 100);
        } else if (promotion.promotion_type_id === 2) {
          //fixed
          discount = promotion.discount_value;
        }
      }
    }

    // 3. Compute the final amount (ensure it never drops below zero)
    const finalAmount = Math.max(amount - discount, 0);
    return finalAmount;
  } catch (err: any) {
    console.error("Error calculating cart price (staging):", err.message);
    throw new Error(`Error in calculateCartPriceStaging: ${err.message}`);
  }
}

async function createTemporaryOrderStaging(
  supabase: any,
  cart: CartDataStaging,
  locationId: number,
  timeRequested: number,
  promotionId?: number,
  customerInfo?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  }
): Promise<number> {
  try {
    const { data, error } = await supabase
      .schema("staging")
      .from("temporary_orders")
      .insert([
        {
          cart: cart,
          location_id: locationId,
          time_requested: timeRequested,
          promotion_id: promotionId,
          first_name: customerInfo?.firstName || null,
          last_name: customerInfo?.lastName || null,
          email: customerInfo?.email || null,
          phone: customerInfo?.phone || null,
        },
      ])
      .select("temporary_order_id")
      .single();

    if (error) throw new Error(error.message);

    console.log("Temporary order created with ID:", data.temporary_order_id);
    return data.temporary_order_id;
  } catch (err: any) {
    console.error("Supabase insert error:", err.message);
    throw new Error(`Failed to store temporary order - ${err.message}`);
  }
}

async function sendConfirmationEmailStaging(
  orderId: number
): Promise<{ success: boolean; error?: string; data?: any }> {
  try {
    console.log("Sending confirmation email for staging order:", orderId);

    // For now, return success without actually sending email
    // This can be enhanced later to format the email with the new schema structure
    console.log(
      "Email sending logic for staging order - implementation needed"
    );

    return {
      success: true,
      data: { message: "Staging email functionality placeholder" },
    };
  } catch (error: any) {
    console.error("Error sending staging email:", error);
    return { success: false, error: error.message };
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'simulate-payment-success',
    timestamp: new Date().toISOString()
  });
});

// Simulate payment success endpoint - keeping identical logic to original
app.post('/', async (req: any, res: any) => {
  // Development CORS (current)
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const {
      cart,
      time,
      promoCode,
      locationId,
      franchiseId,
      customerInfo,
    }: {
      cart: CartDataStaging;
      time: number;
      promoCode?: string;
      locationId: string;
      paymentType: string;
      franchiseId: number;
      customerInfo?: {
        firstName?: string;
        lastName?: string;
        email?: string;
        phone?: string;
      };
    } = req.body;

    if (!locationId) {
      return res
        .status(400)
        .json({ error: "Missing locationId in request body" });
    }

    if (!franchiseId) {
      return res
        .status(400)
        .json({ error: "Missing franchiseId in request body" });
    }

    if (!cart || cart.items.length === 0) {
      console.log("Cart is empty, payment intent was not created.");
      return res.status(200).json({});
    }

    try {
      // Validate promo code and get promotion data
      const { promotion } = await validatePromoCodeStaging(
        supabase,
        promoCode || "",
        franchiseId
      );

      // Create temporary order with customer info
      const orderId = await createTemporaryOrderStaging(
        supabase,
        cart,
        parseInt(locationId),
        time,
        promotion?.id,
        customerInfo
      );

      // Calculate cart total with tax for display
      const cartAmount = promoCode
        ? await calculateCartPriceStaging(
            supabase,
            cart,
            franchiseId,
            promoCode
          )
        : await calculateCartPriceStaging(supabase, cart, franchiseId);

      const amount = Math.ceil(cartAmount * 1.06);
      console.log("Calculated cart total (in cents, after tax):", amount);

      // SIMULATE PAYMENT SUCCESS - Skip Stripe and process order directly
      console.log("Simulating payment success for order:", orderId);

      // Call the RPC function to create permanent order from temporary order
      const { data: rpcResult, error: rpcError } = await supabase.rpc(
        "create_order_from_temp",
        {
          p_temporary_order_id: orderId,
        }
      );

      if (rpcError) {
        console.error("RPC function error:", rpcError.message);
        throw new Error(`Failed to create order via RPC: ${rpcError.message}`);
      }

      const permanentOrderId = rpcResult.order_id;
      console.log(
        "Order created successfully via RPC:",
        permanentOrderId,
        rpcResult
      );

      // Email sending disabled for this simulation endpoint
      // if (customerInfo?.email) {
      //   try {
      //     const emailResult = await sendConfirmationEmailStaging(permanentOrderId);
      //     if (emailResult.success) {
      //       console.log("Confirmation email sent successfully");
      //     } else {
      //       console.warn("Email sending failed:", emailResult.error);
      //     }
      //   } catch (error: any) {
      //     console.error("Error sending confirmation email:", error.message);
      //   }
      // }

      // Queue receipt printing
      try {
        const printResponse = await fetch(
          `${process.env.RAILWAY_PRINT_RECEIPT_URL || "https://printreceipt-production.up.railway.app"}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              locationId: parseInt(locationId),
              orderId: permanentOrderId,
              is_supplier_order: false,
            }),
          }
        );

        if (printResponse.ok) {
          console.log("Receipt print request queued successfully");
        } else {
          console.warn("Failed to queue receipt print request");
        }
      } catch (error: any) {
        console.error("Error queuing receipt print:", error.message);
      }

      // Return simulation success response
      res.json({
        success: true,
        orderId: permanentOrderId,
        temporaryOrderId: orderId,
        totalAmount: amount,
        message: "Payment simulated successfully",
        simulatedPayment: true,
      });
    } catch (err: any) {
      console.error("Payment simulation error:", err.message);
      return res.status(500).json({
        error: err.message,
      });
    }
  } catch (error: any) {
    console.error("Payment simulation error:", error);
    res.status(500).json({
      error: "Failed to simulate payment",
      details: error.message,
    });
  }
});

// OPTIONS handler for CORS
app.options('/', (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.status(200).end();
});

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({
    error: "Route not found",
    service: "simulate-payment-success",
    path: req.path,
    method: req.method
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Simulate Payment Success Service running on port ${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
});