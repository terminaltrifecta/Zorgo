import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
<<<<<<< HEAD
=======
import { Resend } from "resend";
>>>>>>> amigos-to-transition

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
<<<<<<< HEAD
=======

// Resend client setup
export const resend = new Resend(process.env.RESEND_API_KEY!);
>>>>>>> amigos-to-transition
