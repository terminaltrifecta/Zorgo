import { createClient, SupabaseClientOptions } from "@supabase/supabase-js";

const supabaseUrl = "https://qjlxxwvzvowwuafdxzdx.supabase.co";
const publicKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqbHh4d3Z6dm93d3VhZmR4emR4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1MjgxNjg4MywiZXhwIjoyMDY4MzkyODgzfQ.dWuCJM8dsempjWopZ0ChQscRzIRCNzH6e_iyBZLZMTo";

let supabaseOptions: SupabaseClientOptions<"public"> = {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
};

export const supabase = createClient(supabaseUrl, publicKey, supabaseOptions);

export default { supabase };
