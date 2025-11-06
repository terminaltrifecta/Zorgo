import { createClient as createSupabaseClient, SupabaseClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import { Resend } from "resend";

// safety check on environmental variables
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error("Missing Supabase URL or key");
}

export const supabase = createSupabaseClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
) as any;
/**
 * for some reason, not typing supabase
 * as any causes runtime errors for backend on pnpm dev
 */


// Redis client setup
export const redis = Redis.fromEnv();

// Resend client setup
export const resend = new Resend(process.env.RESEND_API_KEY!);