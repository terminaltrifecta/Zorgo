import { createServerClient } from "@supabase/ssr";
import { FranchiseStatus, FranchiseStatusSchema, SUPABASE_ANON_KEY, SUPABASE_URL } from "@zorgo/universal";
import { NextResponse, type NextRequest } from "next/server";

const DASHBOARD_PREFIXES = [
	"/performance",
	"/menu",
	"/promotions",
	"/components",
	"/franchise-details",
	"/franchises",
	"/locations",
	"/configure-location",
	"/receipts",
	"/ingredients",
	"/catering",
	"/sales",
];

const PUBLIC_EXCEPTIONS = [
	"/catering/confirm",
];

function isPublicException(pathname: string) {
	return PUBLIC_EXCEPTIONS.some(
		(p) => pathname === p || pathname.startsWith(p + "/")
	);
}

function isDashboardRoute(pathname: string) {
	return DASHBOARD_PREFIXES.some(
		(p) => pathname === p || pathname.startsWith(p + "/")
	);
}

export async function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;

	// Legacy route redirects
	if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
		const url = request.nextUrl.clone();
		url.pathname = pathname.replace(/^\/dashboard/, "/performance");
		return NextResponse.redirect(url);
	}
	if (pathname === "/franchise" || pathname.startsWith("/franchise/")) {
		const url = request.nextUrl.clone();
		url.pathname = pathname.replace(/^\/franchise/, "/franchise-details");
		return NextResponse.redirect(url);
	}

	// Build a Supabase server client that reads/writes cookies on the response
	let supabaseResponse = NextResponse.next({ request });

	const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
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
	});

	// Refresh the session (important — keeps cookies alive)
	const {
		data: { user },
	} = await supabase.auth.getUser();

	const isProtected = isDashboardRoute(pathname);
	const isOnboarding = pathname === "/onboarding" || pathname.startsWith("/onboarding/");
	const isLogin = pathname === "/auth/login";

	// --- /auth/login: redirect away if already logged in ---
	if (isLogin && user) {
		const url = request.nextUrl.clone();
		url.pathname = "/franchises";
		return NextResponse.redirect(url);
	}

	// --- Protected routes & /onboarding: require a session ---
	if ((isProtected || isOnboarding) && !isPublicException(pathname) && !user) {
		const url = request.nextUrl.clone();
		url.pathname = "/auth/login";
		return NextResponse.redirect(url);
	}

	// --- For dashboard and onboarding routes, resolve franchise status ---
	if (user && (isProtected || isOnboarding)) {
		const status = await resolveFranchiseStatus(supabase, user.id);

		if (isProtected && status !== "healthy") {
			const url = request.nextUrl.clone();
			url.pathname = "/onboarding";
			return NextResponse.redirect(url);
		}

		if (isOnboarding && status === "healthy") {
			const url = request.nextUrl.clone();
			url.pathname = "/franchises";
			return NextResponse.redirect(url);
		}
	}

	return supabaseResponse;
}

async function resolveFranchiseStatus(
	supabase: any,
	userId: string
): Promise<FranchiseStatus> {
	try {
		const { data: perms, error: permErr } = await supabase
			.from("permissions")
			.select("id")
			.eq("user_id", userId)
			.limit(1);

		if (!permErr && perms && perms.length > 0) {
			return "healthy";
		}

		const { data: req, error: reqErr } = await supabase
			.from("requests")
			.select("status")
			.eq("user_id", userId)
			.maybeSingle();

		if (reqErr || !req) return "guest";

		return FranchiseStatusSchema.parse(req.status);
	} catch {
		return "guest";
	}
}

export const config = {
	matcher: [
		"/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
	],
};
