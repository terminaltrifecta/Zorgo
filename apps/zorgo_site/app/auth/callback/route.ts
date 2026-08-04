import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";

export async function GET(request: NextRequest) {
	const { searchParams, origin } = new URL(request.url);
	const code = searchParams.get("code");
	const tokenHash = searchParams.get("token_hash");

	if (code || tokenHash) {
		const response = NextResponse.redirect(`${origin}/franchises`);

		const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
			cookies: {
				getAll: () => request.cookies.getAll(),
				setAll: (toSet) => {
					toSet.forEach(({ name, value, options }) =>
						response.cookies.set(name, value, options)
					);
				},
			},
		});

		// Invites arrive as token_hash, not code: an admin-generated link has no PKCE
		// verifier to exchange, and Supabase's own action_link returns the session in a
		// URL fragment this handler can never read.
		const { error } = tokenHash
			? await supabase.auth.verifyOtp({ type: "invite", token_hash: tokenHash })
			: await supabase.auth.exchangeCodeForSession(code!);
		if (!error) return response;
	}

	return NextResponse.redirect(`${origin}/auth/login`);
}
