import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";

// safety check on environmental variables
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error("Missing Supabase URL or key");
}

export const supabase = createSupabaseClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

// Redis client setup
export const redis = Redis.fromEnv();
