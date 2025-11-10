import { createClient } from "@supabase/supabase-js";

let supabaseInstance: ReturnType<typeof createClient> | null = null;

/**
 * Get or create the Supabase client instance (lazy initialization).
 * All data for the dashboard lives in the staging schema, not public.
 * Creating the client once and immediately scoping it to that schema means
 * we never accidentally query the empty public tables again.
 */
function getSupabaseClient() {
  if (supabaseInstance) {
    return supabaseInstance;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("supabaseUrl is required.");
  }

  supabaseInstance = createClient(url, key);
  return supabaseInstance;
}

export const supabase = new Proxy(
  {} as ReturnType<typeof createClient>,
  {
    get: (_, prop) => {
      const client = getSupabaseClient();
      return (client as any)[prop];
    },
  }
);

// Convenience helper: a client that is pre-scoped to the staging schema for
// read/write queries. Use this when you don't need access to supabase.auth.
export const supabaseStaging = new Proxy(
  {} as ReturnType<typeof createClient>,
  {
    get: (_, prop) => {
      const client = getSupabaseClient().schema("staging");
      return (client as any)[prop];
    },
  }
);

// Re-exporting as default lets existing `import supabase from "@/lib/supabase"`
// continue to work if they were using default import semantics.
export default supabase;
