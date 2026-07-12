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

	// Public routes — let through unconditionally
	if (pathname.startsWith("/auth/callback") || pathname === "/no-access") {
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

	// Role-gate: check portal_role for authenticated users on portal routes
	if (user && pathname.startsWith("/portal")) {
		const { data: perm } = await supabase
			.from("permissions")
			.select("portal_role")
			.eq("user_id", user.id)
			.not("portal_role", "is", null)
			.maybeSingle();

		// No portal_role — show no-access page instead of looping back to login
		if (!perm?.portal_role) {
			return NextResponse.redirect(new URL("/no-access", request.url));
		}

		// Reps cannot access settings
		if (perm.portal_role === "rep" && pathname.startsWith("/portal/settings")) {
			return NextResponse.redirect(new URL("/portal/sales", request.url));
		}
	}

	return supabaseResponse;
}

export const config = {
	matcher: [
		"/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
	],
};
