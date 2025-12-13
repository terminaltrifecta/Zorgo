import {
  createClient as createSupabaseClient,
  SupabaseClient,
} from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import { Resend } from "resend";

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
