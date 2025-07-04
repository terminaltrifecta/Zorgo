import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  calculateCartPriceStaging,
  validatePromoCodeStaging,
  getStripeAccountIdForLocationStaging,
  createPaymentIntent,
  supabase, 
  createTemporaryOrderStaging,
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
  quantity: number;
  price: number; // Price in cents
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
      paymentType,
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

    if (!paymentType) {
      return res
        .status(400)
        .json({ error: "Missing paymentType in request body" });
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
      // Get Stripe account ID for the location
      const stripeAccountId = await getStripeAccountIdForLocationStaging(
        supabase,
        locationId
      );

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

      // Calculate cart total with tax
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

      // Create payment intent
      const paymentIntent = await createPaymentIntent(
        amount,
        orderId,
        locationId,
        paymentType,
        stripeAccountId
      );

      res.json({
        clientSecret: paymentIntent.client_secret,
        paymentIntent: {
          id: paymentIntent.id,
          amount: paymentIntent.amount,
          currency: paymentIntent.currency,
          status: paymentIntent.status,
        },
      });
    } catch (err: any) {
      console.error("Payment intent creation error:", err.message);
      return res.status(500).json({
        error: err.message,
      });
    }
  } catch (error: any) {
    console.error("Payment intent creation error:", error);
    res.status(500).json({
      error: "Failed to create payment intent",
      details: error.message,
    });
  }
}
