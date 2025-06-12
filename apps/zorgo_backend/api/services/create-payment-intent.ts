import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { OrderedItemData } from "@zorgo/shared";
import {
  calculateCartPrice,
  validatePromoCode,
  getStripeAccountIdForLocation,
  createPaymentIntent,
  supabase,
  createTemporaryOrder,
} from "../../lib";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Development CORS (current)
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  // Production CORS (uncomment and replace above in production)
  // res.setHeader("Access-Control-Allow-Origin", "https://yourdomain.com");
  // res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  // res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  // res.setHeader("Access-Control-Allow-Credentials", "true");
  // res.setHeader("Access-Control-Max-Age", "86400"); // Cache preflight for 24 hours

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
      firstName,
      lastName,
      phone,
    }: {
      cart: OrderedItemData[];
      time: number;
      promoCode?: string;
      locationId: string;
      paymentType: string;
      franchiseId: number;
      firstName?: string; //only for pos
      lastName?: string; //only for pos
      phone?: string; //only for pos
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

    if (!cart || cart.length === 0) {
      console.log("Cart is empty, payment intent was not created.");
      return res.status(200).json({});
    }

    try {
      // Get Stripe account ID for the location
      const stripeAccountId = await getStripeAccountIdForLocation(
        supabase,
        locationId
      );

      // Validate promo code and get promotion data
      const { promotion } = await validatePromoCode(
        supabase,
        promoCode || "",
        franchiseId
      );

      // Create temporary order
      const orderId = await createTemporaryOrder(
        supabase,
        cart,
        7, //parseInt(locationId),
        time,
        promotion?.id,
        firstName,
        lastName,
        phone
      );

      // Calculate cart total with tax
      const cartAmount = promoCode
        ? await calculateCartPrice(supabase, cart, franchiseId, promoCode)
        : await calculateCartPrice(supabase, cart, franchiseId);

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
