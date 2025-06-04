import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { calculateCartPrice, validatePromoCode } from "@zorgo/utils";
import type { OrderedItemData } from "@zorgo/shared";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-11-20.acacia",
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

let order_id: number;
let amount: number;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Enable CORS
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
      location,
      hours,
      promoCode,
    }: {
      cart: OrderedItemData[];
      time: string;
      location: number;
      hours: any;
      promoCode?: string;
    } = req.body;

    console.log(cart, time, location, hours, promoCode);

    // Check if the cart is empty
    if (!cart || cart.length === 0) {
      console.log("Cart is empty, payment intent was not created.");
      return res.status(200).json({});
    }

    // Store the temporary cart data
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
            location_id: location,
            time_requested: time,
            promotion_id: promotion && promotion?.id,
          },
        ])
        .select()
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

    // Calculate the order amount from the cart
    try {
      promoCode
        ? (amount = Math.ceil(
            (await calculateCartPrice(supabase, cart, promoCode)) * 1.06
          ))
        : (amount = Math.ceil(
            (await calculateCartPrice(supabase, cart)) * 1.06
          ));
      console.log("Calculated cart total (in cents):", amount);
    } catch (err: any) {
      console.error("Error in calculateCartPrice:", err.message);
      return res.status(500).json({
        error: `Failed to calculate cart price: ${err.message}`,
      });
    }

    // Create a PaymentIntent with the order amount and currency
    try {
      const paymentIntent = await stripe.paymentIntents.create(
        {
          amount: amount,
          currency: "usd",
          metadata: { id: order_id },
          automatic_payment_methods: { enabled: true },
          application_fee_amount: Math.floor(0.02 * amount),
        },
        {
          stripeAccount: process.env.NEXT_PUBLIC_STRIPE_ACCOUNT,
        }
      );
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
