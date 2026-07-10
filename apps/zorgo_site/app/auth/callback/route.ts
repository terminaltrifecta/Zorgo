import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";

export async function GET(request: NextRequest) {
	const { searchParams, origin } = new URL(request.url);
	const code = searchParams.get("code");

	const host = (request.headers.get("host") ?? "").split(":")[0] ?? "";
	const isDevHost = host.startsWith("dev.");
	const landingPath = isDevHost ? "/" : "/dashboard";
	const loginPath = isDevHost ? "/login" : "/auth/login";

	if (code) {
		const response = NextResponse.redirect(`${origin}${landingPath}`);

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

		const { error } = await supabase.auth.exchangeCodeForSession(code);
		if (!error) return response;
	}

	return NextResponse.redirect(`${origin}${loginPath}`);
}
