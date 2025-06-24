import { createClient } from "@supabase/supabase-js";

// Create a single, reusable Supabase client for the backend
export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);
