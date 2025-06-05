import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { calculateCartPrice, validatePromoCode } from "@zorgo/utils";
import type { OrderedItemData } from "@zorgo/shared";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

let order_id: number;
let amount: number;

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
    }: {
      cart: OrderedItemData[];
      time: number;
      promoCode?: string;
      locationId: string;
      paymentType: string;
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

    let stripeAccountId: string;
    try {
      const { data: locationData, error: locationError } = await supabase
        .from("locations")
        .select("stripe_account_id")
        .eq("location_id", locationId)
        .single();

      if (locationError) throw locationError;
      if (!locationData || !locationData.stripe_account_id) {
        return res.status(404).json({
          error: `Stripe account not found for location ID: ${locationId}`,
        });
      }
      stripeAccountId = locationData.stripe_account_id;
    } catch (err: any) {
      console.error("Error fetching Stripe Account ID:", err.message);
      return res
        .status(500)
        .json({ error: `Failed to fetch Stripe account ID - ${err.message}` });
    }

    if (!cart || cart.length === 0) {
      console.log("Cart is empty, payment intent was not created.");
      return res.status(200).json({});
    }

    try {
      const { valid, promotion } = await validatePromoCode(
        supabase,
        promoCode || ""
      );

      const { data, error } = await supabase
        .from("temporary_orders")
        .insert([
          {
            cart: cart,
            location_id: parseInt(locationId),
            time_requested: time,
            promotion_id: promotion && promotion?.id,
          },
        ])
        .select("temporary_order_id")
        .single();

      if (error) throw new Error(error.message);
      console.log("Temporary order created with ID:", data.temporary_order_id);
      order_id = data.temporary_order_id;
    } catch (err: any) {
      console.error("Supabase insert error:", err.message);
      return res.status(500).json({
        error: `Failed to store temporary order - ${err.message}`,
      });
    }

    try {
      const cartAmount = promoCode
        ? await calculateCartPrice(supabase, cart, promoCode)
        : await calculateCartPrice(supabase, cart);

      amount = Math.ceil(cartAmount * 1.06);
      console.log("Calculated cart total (in cents, after tax):", amount);
    } catch (err: any) {
      console.error("Error in calculateCartPrice:", err.message);
      return res.status(500).json({
        error: `Failed to calculate cart price: ${err.message}`,
      });
    }

    let applicationFeeAmount = 0;
    if (paymentType.toUpperCase() === "ONLINE") {
      applicationFeeAmount = Math.floor(0.02 * amount);
    } else if (paymentType.toUpperCase() === "POS") {
      applicationFeeAmount = Math.floor(0.01 * amount);
    } else {
      return res.status(400).json({
        error: `Invalid X-Payment-Type: ${paymentType}. Must be 'POS' or 'Online'.`,
      });
    }

    console.log("Preparing to create PaymentIntent with:");
    console.log(`  Stripe Account ID (Destination): ${stripeAccountId}`);
    console.log(`  Payment Type: ${paymentType}`);
    console.log(`  Final Amount (cents): ${amount}`);
    console.log(`  Application Fee Amount (cents): ${applicationFeeAmount}`);

    try {
      const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
        amount: amount,
        currency: "usd",
        metadata: {
          internal_order_id: order_id.toString(),
          location_id: locationId,
          payment_type: paymentType,
        },
        automatic_payment_methods: { enabled: true },
        transfer_data: {
          destination: stripeAccountId,
        },
      };

      if (applicationFeeAmount > 0) {
        paymentIntentParams.application_fee_amount = applicationFeeAmount;
      }

      const paymentIntent =
        await stripe.paymentIntents.create(paymentIntentParams);

      console.log("PaymentIntent created successfully:", paymentIntent.id);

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
      console.error("Stripe PaymentIntent error:", err.message);
      return res.status(500).json({
        error: `Failed to create payment intent - ${err.message}`,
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
