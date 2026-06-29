export const runtime = "experimental-edge";

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";

export default async function middleware(request: NextRequest) {
	const { pathname } = request.nextUrl;

	let supabaseResponse = NextResponse.next({ request });

	const supabase = createServerClient(
		SUPABASE_URL,
		SUPABASE_ANON_KEY,
		{
			cookies: {
				getAll: () => request.cookies.getAll(),
				setAll: (cookiesToSet) => {
					cookiesToSet.forEach(({ name, value }) =>
						request.cookies.set(name, value)
					);
					supabaseResponse = NextResponse.next({ request });
					cookiesToSet.forEach(({ name, value, options }) =>
						supabaseResponse.cookies.set(name, value, options)
					);
				},
			},
		}
	);

	const {
		data: { user },
	} = await supabase.auth.getUser();

	// Allow OAuth callback untouched
	if (pathname.startsWith("/auth/callback")) {
		return supabaseResponse;
	}

	const isLogin = pathname === "/";

	// Redirect unauthenticated users to login
	if (!user && !isLogin) {
		return NextResponse.redirect(new URL("/", request.url));
	}

	// Redirect authenticated users from login to portal
	if (user && isLogin) {
		return NextResponse.redirect(new URL("/portal", request.url));
	}

	return supabaseResponse;
}

export const config = {
	matcher: [
		"/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
	],
};
