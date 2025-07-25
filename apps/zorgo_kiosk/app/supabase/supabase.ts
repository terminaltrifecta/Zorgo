import { createClient, SupabaseClientOptions } from "@supabase/supabase-js";

const supabaseUrl = "https://qjlxxwvzvowwuafdxzdx.supabase.co";
const publicKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqbHh4d3Z6dm93d3VhZmR4emR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI4MTY4ODMsImV4cCI6MjA2ODM5Mjg4M30.jplTvtUtKSSFonYk8FejvIyfzpR6ixSTy769sLB0BKw";

let supabaseOptions: SupabaseClientOptions<"public"> = {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
};

export const supabase = createClient(supabaseUrl, publicKey, supabaseOptions);

export default { supabase };
