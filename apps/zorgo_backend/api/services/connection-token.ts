import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";
import { getStripeAccountIdForLocation } from "../../lib/zorgo/location";
import { supabase } from "../../lib/zorgo/supabaseClient";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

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

  if (req.method !== "POST") return res.status(405).end();

  try {
    const { locationId } = req.body;

    console.log("🔗 Connection token request for locationId:", locationId);

    if (!locationId) {
      console.log("❌ Missing locationId in connection token request");
      return res.status(400).json({
        error: "Missing locationId in request body",
      });
    }

    // Get Stripe account ID for the location (same logic as payment intent creation)
    console.log("🔍 Getting Stripe account ID for location:", locationId);
    const stripeAccountId = await getStripeAccountIdForLocation(
      supabase,
      locationId.toString()
    );
    console.log("✅ Found Stripe account ID:", stripeAccountId);

    // Create connection token for the same connected account used for payment intents
    const connectionToken = await stripe.terminal.connectionTokens.create(
      {}, // connection token params
      {
        stripeAccount: stripeAccountId, // 🔑 KEY: Use same account as payment intent
      }
    );

    console.log(
      "✅ Connection token created successfully for account:",
      stripeAccountId
    );
    console.log(
      "🔗 Token preview:",
      connectionToken.secret.substring(0, 20) + "..."
    );

    res.json({
      secret: connectionToken.secret,
      // Include debug info in development
      ...(process.env.NODE_ENV === "development" && {
        debug: {
          locationId,
          tokenPreview: connectionToken.secret.substring(0, 20) + "...",
        },
      }),
    });
  } catch (error: any) {
    console.error("❌ Connection token creation error:", error.message);
    console.error("Full error:", error);

    res.status(500).json({
      error: "Failed to create connection token:" + error.message,
      details:
        process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
}
