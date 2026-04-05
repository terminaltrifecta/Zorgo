import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client for backend workers and APIs.
 * `appName` is sent as `x-client-info` for debugging in Supabase logs.
 */
export function createBackendSupabase(appName: string): SupabaseClient {
	const url = process.env.SUPABASE_URL;
	const key = process.env.SUPABASE_SECRET_KEY;
	if (!url || !key) {
		throw new Error(
			"SUPABASE_URL and SUPABASE_SECRET_KEY must be set for createBackendSupabase",
		);
	}
	return createClient(url, key, {
		auth: { persistSession: false, autoRefreshToken: false },
		global: {
			headers: { "x-client-info": appName },
		},
	});
}
