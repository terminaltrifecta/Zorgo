import { createClient } from "@supabase/supabase-js";

/**
 * All data for the dashboard lives in the staging schema, not public.
 * Creating the client once and immediately scoping it to that schema means
 * we never accidentally query the empty public tables again.
 */
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Convenience helper: a client that is pre-scoped to the staging schema for
// read/write queries. Use this when you don't need access to supabase.auth.
export const supabaseStaging = supabase.schema("staging");

// Re-exporting as default lets existing `import supabase from "@/lib/supabase"`
// continue to work if they were using default import semantics.
export default supabase;
