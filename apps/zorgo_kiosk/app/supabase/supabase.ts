import { createClient, SupabaseClientOptions } from "@supabase/supabase-js";

import { config } from '../config/environment';

if (!config.SUPABASE_URL || !config.SUPABASE_ANON_KEY) {
  throw new Error('Supabase configuration missing. Please check your environment variables.');
}

const supabaseUrl = config.SUPABASE_URL;
const publicKey = config.SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, publicKey);

export default { supabase };
