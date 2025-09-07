import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";
import {
  getStripeAccountIdForLocation,
  getStripeAccountIdForLocationStaging,
} from "../../lib/zorgo/location";
import { supabase } from "../../lib/zorgo/supabaseClient";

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
    const { locationId, schema } = req.body;

    // Normalize schema name (default to public)
    const schemaName: string = (schema || "public").toString().toLowerCase();

    console.log("🔗 Connection token request for locationId:", locationId);
    console.log("🗄️  Using schema:", schemaName);

    if (!locationId) {
      console.log("❌ Missing locationId in connection token request");
      return res.status(400).json({
        error: "Missing locationId in request body",
      });
    }

    // Pick correct Stripe secret key depending on the schema.
    const stripeSecretKey =
      schemaName === "staging"
        ? process.env.TEST_STRIPE_SECRET_KEY
        : process.env.STRIPE_SECRET_KEY;

    if (!stripeSecretKey) {
      return res.status(500).json({
        error: `Stripe secret key for schema '${schemaName}' is not configured`,
      });
    }

    const stripe = new Stripe(stripeSecretKey);

    // Get Stripe account ID for the location to match payment intent context
    console.log("🔍 Getting Stripe account ID for location:", locationId);

    const stripeAccountId =
      schemaName === "staging"
        ? await getStripeAccountIdForLocationStaging(
            supabase,
            locationId.toString()
          )
        : await getStripeAccountIdForLocation(supabase, locationId.toString());
    console.log("✅ Found Stripe account ID:", stripeAccountId);

    // Create connection token on the SAME connected account as payment intents
    console.log(
      "🔗 Creating connection token on connected account:",
      stripeAccountId
    );
    const connectionToken = await stripe.terminal.connectionTokens.create(
      {},
      { stripeAccount: stripeAccountId }
    );

    // TODO: In production, uncomment the logic below to use connected accounts for real readers
    /*
    let connectionToken;

    if (forSimulatedReader) {
      // For simulated readers, create a connection token on your main Stripe account
      console.log("🤖 Creating connection token for simulated reader on main account");
      connectionToken = await stripe.terminal.connectionTokens.create({});
    } else {
      // For real readers, use the connected account logic
      console.log("🔍 Getting Stripe account ID for location:", locationId);
      const stripeAccountId = await getStripeAccountIdForLocation(
        supabase,
        locationId.toString()
      );
      console.log("✅ Found Stripe account ID:", stripeAccountId);

      connectionToken = await stripe.terminal.connectionTokens.create(
        {},
        { stripeAccount: stripeAccountId }
      );
    }
    */

    console.log("✅ Connection token created successfully");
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
