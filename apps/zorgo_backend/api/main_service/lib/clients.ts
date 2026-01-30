import {
  createClient as createSupabaseClient,
  SupabaseClient,
} from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import { Resend } from "resend";
import twilio from "twilio";

// safety check on environmental variables
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error("Missing Supabase URL or key");
}

// Log Supabase configuration (without exposing full keys)
console.log("[SUPABASE] Initializing client with:", {
  url: process.env.SUPABASE_URL,
  keyPrefix: process.env.SUPABASE_SECRET_KEY?.substring(0, 20) + "...",
  keyLength: process.env.SUPABASE_SECRET_KEY?.length,
});

export const supabase = createSupabaseClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  {
    auth: {
      persistSession: false, // Server-side doesn't need session persistence
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 10, // Prevent throttling
      },
      timeout: 30000, // 30 second timeout for connections
    },
    global: {
      headers: {
        "x-client-info": "zorgo-backend",
      },
    },
  }
);
/**
 * for some reason, not typing supabase
 * as any causes runtime errors for backend on pnpm dev
 */

// Redis client setup
export const redis = Redis.fromEnv();

// Resend client setup
export const resend = new Resend(process.env.RESEND_API_KEY!);

// Twilio: Master API keys from .env, subaccount SID from database per-franchise
const twilioApiKeySid = process.env.TWILIO_API_KEY_SID;
const twilioApiKeySecret = process.env.TWILIO_API_KEY_SECRET;

/**
 * Creates a Twilio client scoped to a specific franchise's subaccount
 * Uses master API keys + franchise subaccount SID
 */
export const getTwilioClientForSubaccount = (subaccountSid: string) => {
  if (!twilioApiKeySid || !twilioApiKeySecret) {
    throw new Error("Missing TWILIO_API_KEY_SID or TWILIO_API_KEY_SECRET");
  }
  return twilio(twilioApiKeySid, twilioApiKeySecret, { accountSid: subaccountSid });
};



/**
 * This is how you test the twilio endpoint
 * launch backend with pnpm dev
# Send SMS
curl -X POST http://localhost:3000/send-sms \
-H "Content-Type: application/json" \
-d '{"franchiseId": 1, "phone": "+15863501415", "message": "Test!"}'

please delete this after testing
 */