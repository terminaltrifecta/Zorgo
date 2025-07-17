import express from 'express';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const router = express.Router();

// Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

// Utility functions
async function getStripeAccountIdForLocationStaging(
  supabase: any,
  locationId: string
): Promise<string> {
  try {
    const { data: locationData, error: locationError } = await supabase
      .schema("staging")
      .from("locations")
      .select("stripe_account_id")
      .eq("location_id", locationId)
      .single();

    console.log("locationId", locationId);
    console.log("locationData", locationData);
    console.log("locationError", locationError);

    if (locationError) throw locationError;

    if (!locationData || !locationData.stripe_account_id) {
      throw new Error(
        `Stripe account not found for location ID: ${locationId}`
      );
    }

    return locationData.stripe_account_id;
  } catch (err: any) {
    console.error("Error fetching Stripe Account ID (staging):", err.message);
    throw new Error(`Failed to fetch Stripe account ID - ${err.message}`);
  }
}

async function getStripeAccountIdForLocation(
  supabase: any,
  locationId: string
): Promise<string> {
  try {
    const { data: locationData, error: locationError } = await supabase
      .from("locations")
      .select("stripe_account_id")
      .eq("location_id", locationId)
      .single();

    if (locationError) throw locationError;

    if (!locationData || !locationData.stripe_account_id) {
      throw new Error(
        `Stripe account not found for location ID: ${locationId}`
      );
    }

    return locationData.stripe_account_id;
  } catch (err: any) {
    console.error("Error fetching Stripe Account ID:", err.message);
    throw new Error(`Failed to fetch Stripe account ID - ${err.message}`);
  }
}

// Health check for this specific route
router.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'connection-token',
    timestamp: new Date().toISOString()
  });
});

// Connection token endpoint
router.post('/', async (req, res) => {
  // Development CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const { locationId, schema } = req.body;

    // Normalize schema name (default to public)
    const schemaName: string = (schema || "public").toString().toLowerCase();

    console.log("🔗 Connection token request for locationId:", locationId);
    console.log("🗄️  Using schema:", schemaName);

    if (!locationId) {
      console.log("❌ Missing locationId in connection token request");
      res.status(400).json({
        error: "Missing locationId in request body",
      });
      return;
    }

    // Pick correct Stripe secret key depending on the schema
    const stripeSecretKey =
      schemaName === "staging"
        ? process.env.TEST_STRIPE_SECRET_KEY
        : process.env.STRIPE_SECRET_KEY;

    if (!stripeSecretKey) {
      res.status(500).json({
        error: `Stripe secret key for schema '${schemaName}' is not configured`,
      });
      return;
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
});

// OPTIONS handler for CORS
router.options('/', (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.status(200).end();
});

export default router;