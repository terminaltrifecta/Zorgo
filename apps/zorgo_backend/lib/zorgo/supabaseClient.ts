import { createClient } from "@supabase/supabase-js";

// Create a single, reusable Supabase client for the backend
export function createSupabaseClient(supabaseUrl: string, supabaseSecretKey: string) {

	if (!supabaseUrl || !supabaseSecretKey) {
		throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY");
	}

	return createClient(supabaseUrl, supabaseSecretKey, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
			detectSessionInUrl: false,
		},
	});
}
