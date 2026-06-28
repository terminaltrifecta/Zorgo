export const runtime = "experimental-edge";

import { createServerClient } from "@supabase/ssr";
import { z } from "zod";
import { NextResponse, type NextRequest } from "next/server";

const FranchiseStatusSchema = z
	.enum([
		"guest",
		"requested_access",
		"action_required",
		"pending_approval",
		"healthy",
	])
	.default("guest");

type FranchiseStatus = z.infer<typeof FranchiseStatusSchema>;

const DASHBOARD_PREFIXES = [
	"/dashboard",
	"/menu",
	"/promotions",
	"/components",
	"/franchise",
	"/receipts",
	"/ingredients",
	"/ingredient-inventory",
	"/batch-prep",
	"/catering",
];

function isDevHost(request: NextRequest) {
	const host = (request.headers.get("host") ?? "").split(":")[0] ?? "";
	return host.startsWith("dev.");
}

/**
 * Routing for the dev.* subdomain: the whole app is rewritten under /dev,
 * URLs stay clean (dev.zorgo.ai/sales -> renders app/dev/(portal)/...), and
 * every page except /login requires an authenticated Supabase session.
 */
function handleDevHost(
	request: NextRequest,
	user: unknown,
	supabaseResponse: NextResponse,
) {
	const { pathname } = request.nextUrl;

	// Let the OAuth callback run untouched so it can set the session cookies.
	if (pathname.startsWith("/auth/callback")) {
		return supabaseResponse;
	}

	const isLogin = pathname === "/login";

	if (!user && !isLogin) {
		const url = request.nextUrl.clone();
		url.pathname = "/login";
		return NextResponse.redirect(url);
	}

	if (user && isLogin) {
		const url = request.nextUrl.clone();
		url.pathname = "/";
		return NextResponse.redirect(url);
	}

	const url = request.nextUrl.clone();
	url.pathname = pathname === "/" ? "/dev" : `/dev${pathname}`;
	const rewrite = NextResponse.rewrite(url, { request });
	for (const cookie of supabaseResponse.cookies.getAll()) {
		rewrite.cookies.set(cookie);
	}
	return rewrite;
}

const PUBLIC_EXCEPTIONS = ["/catering/confirm"];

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

export default async function middleware(request: NextRequest) {
	const { pathname } = request.nextUrl;

	let supabaseResponse = NextResponse.next({ request });

	const supabase = createServerClient(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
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

	if (isDevHost(request)) {
		return handleDevHost(request, user, supabaseResponse);
	}

	// The /dev tree is only served on the dev.* host. On any other host the
	// internal portal must not be reachable, so send visitors to the home page.
	if (pathname === "/dev" || pathname.startsWith("/dev/")) {
		const url = request.nextUrl.clone();
		url.pathname = "/";
		return NextResponse.redirect(url);
	}

	const isProtected = isDashboardRoute(pathname);
	const isOnboarding =
		pathname === "/onboarding" || pathname.startsWith("/onboarding/");
	const isLogin = pathname === "/auth/login";

	if (isLogin && user) {
		const url = request.nextUrl.clone();
		url.pathname = "/dashboard";
		return NextResponse.redirect(url);
	}

	if (pathname === "/ingredients") {
		const url = request.nextUrl.clone();
		url.pathname = "/ingredient-inventory";
		url.search = request.nextUrl.search;
		return NextResponse.redirect(url);
	}

	if ((isProtected || isOnboarding) && !isPublicException(pathname) && !user) {
		const url = request.nextUrl.clone();
		url.pathname = "/auth/login";
		return NextResponse.redirect(url);
	}

	if (user && (isProtected || isOnboarding)) {
		const status = await resolveFranchiseStatus(supabase, user.id);

		if (isProtected && status !== "healthy") {
			const url = request.nextUrl.clone();
			url.pathname = "/onboarding";
			return NextResponse.redirect(url);
		}

		if (isOnboarding && status === "healthy") {
			const url = request.nextUrl.clone();
			url.pathname = "/dashboard";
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
