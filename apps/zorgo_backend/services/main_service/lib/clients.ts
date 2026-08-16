import { createBackendSupabase } from "@zorgo/backend";
import { Redis } from "@upstash/redis";
import { Resend } from "resend";

export const supabase = createBackendSupabase("zorgo-main-service");

// Redis client setup
export const redis = Redis.fromEnv();

// Resend client setup
export const resend = new Resend(process.env.RESEND_API_KEY!);
