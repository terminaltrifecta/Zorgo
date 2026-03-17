// Use the shared, authenticated Supabase client from `@zorgo`.
// Creating a separate client with `persistSession:false` causes the UI to lose auth context
// (e.g. sidebar franchise name lookups will run unauthenticated and return empty due to RLS).
import { supabase } from "@zorgo";

export { supabase };
export default supabase;
