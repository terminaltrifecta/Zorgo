import { createServerClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";
import { cookies } from "next/headers";

export async function createServerSupabase() {
	const cookieStore = await cookies();

	return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
		cookies: {
			getAll: () => cookieStore.getAll(),
			setAll: (toSet) => {
				try {
					toSet.forEach(({ name, value, options }) =>
						cookieStore.set(name, value, options)
					);
				} catch {
					// setAll can throw in Server Components where cookies are read-only.
					// This is expected when called from middleware refresh paths.
				}
			},
		},
	});
}
