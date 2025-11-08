import express from "express";
import Stripe from "stripe";
import { getStripeAccountIdForLocation } from "../../lib/utils";
import { supabase } from "../../lib/clients";

const router = express.Router();

// Health check for this specific route
router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "connection-token",
    timestamp: new Date().toISOString(),
  });
});

// Connection token endpoint
router.post("/", async (req, res) => {
  // Development CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const { locationId } = req.body;
    console.log("fetching connection token for location", locationId)
    if (!locationId) {
      console.log("❌ Missing locationId in connection token request");
      res.status(400).json({
        error: "Missing locationId in request body",
      });
      return;
    }

    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

    if (!stripeSecretKey) {
      res.status(500).json({
        error: `Stripe secret key is not configured`,
      });
      return;
    }

    const stripe = new Stripe(stripeSecretKey);

    // Get Stripe account ID for the location to match payment intent context

    console.log("🔍 Getting Stripe account ID for location:", locationId);
    const stripeAccountId = await getStripeAccountIdForLocation(
      parseInt(locationId)
    );
    /*
    uncomment this block to use the edward ribbit account, comment out the above
      const stripeAccountId = "acct_1QsWjfFNnWO2txyN";
    
    */


    // edward ribbit account
    //const stripeAccountId = "acct_1QsWjfFNnWO2txyN";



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
router.options("/", (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.status(200).end();
});

export default router;
