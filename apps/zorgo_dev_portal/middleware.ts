export const runtime = "experimental-edge";

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";
import {
	authorize,
	resolveAccess,
	type PageCapability,
} from "@zorgo/universal/capabilities";

// Portal routes don't mirror their capability names — /portal is the analytics overview
// and /portal/devices is one of its sub-pages — so the mapping is stated, not derived.
// Longest prefix first: the bare /portal entry would otherwise swallow every route under it.
const PORTAL_PAGES: [string, PageCapability][] = [
	["/portal/settings", "portal.page.settings"],
	["/portal/sales", "portal.page.sales"],
	["/portal/devices", "portal.page.analytics.devices"],
	["/portal/backend", "portal.page.analytics.backend"],
	["/portal/website", "portal.page.analytics.website"],
	["/portal", "portal.page.analytics.overview"],
];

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
		const access = await resolveAccess(supabase, user.id);

		// No portal_role — show no-access page instead of looping back to login
		if (!access.portalRole) {
			return NextResponse.redirect(new URL("/no-access", request.url));
		}

		// The page gate, asked with the same predicate the nav uses to decide what to
		// render. Sales is the fallback because it is the one page every portal role
		// holds, so the redirect always lands somewhere the caller can open.
		const page = PORTAL_PAGES.find(
			([route]) => pathname === route || pathname.startsWith(route + "/"),
		);
		if (page && !authorize(access, { capability: page[1] })) {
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
