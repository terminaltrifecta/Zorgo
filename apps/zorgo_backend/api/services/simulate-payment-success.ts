import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  calculateCartPriceStaging,
  validatePromoCodeStaging,
  supabase,
  createTemporaryOrderStaging,
  fetchAndFormatCartStaging,
  sendConfirmationEmailStaging,
} from "../../lib";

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Development CORS (current)
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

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
          `${process.env.VERCEL_URL || "http://localhost:3000"}/api/services/print-receipt`,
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
}
