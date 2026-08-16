import { createBackendSupabase } from "@zorgo/backend";
import { createBackendLog } from "@zorgo/backend/log";
import { Redis } from "@upstash/redis";
import { Resend } from "resend";

export const supabase = createBackendSupabase("zorgo-agent-service");
export const redis = Redis.fromEnv();
export const resend = new Resend(process.env.RESEND_API_KEY);
export const event = createBackendLog("agent_service");
