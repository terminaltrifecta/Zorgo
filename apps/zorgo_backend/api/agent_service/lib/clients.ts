import { createBackendSupabase } from "@zorgo/backend";
import { Redis } from "@upstash/redis";

export const supabase = createBackendSupabase("zorgo-agent-service");
export const redis = Redis.fromEnv();
