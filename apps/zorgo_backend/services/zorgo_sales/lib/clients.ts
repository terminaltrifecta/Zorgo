import { createBackendSupabase } from "@zorgo/backend";
import type { SupabaseClient } from "@supabase/supabase-js";

// Annotate so tsc can name the type from our own @supabase/supabase-js
// (without it, declaration emit reaches for a nested copy — TS2742, non-portable).
export const supabase: SupabaseClient = createBackendSupabase("zorgo-sales");
