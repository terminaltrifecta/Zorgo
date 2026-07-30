import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";
import { canPage } from "@zorgo/universal/capabilities";
import { resolveAccess } from "@zorgo/universal/utils/access";
import { firstAllowedPage, pageCapability } from "@/utils/access";

const LOGIN = "/auth/login";
const ONBOARDING = "/onboarding";

/** Pages under a gated prefix that anyone may open — customers confirm catering orders here. */
const PUBLIC = ["/catering/confirm"];

export default async function middleware(request: NextRequest) {
	const { pathname } = request.nextUrl;

	if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/")))
		return NextResponse.next();

	// A route is protected iff a capability is named after its first segment. The
	// matcher can't be derived from PAGE_ROUTES (Next needs it static), so
	// marketing pages do reach this function — they just leave before it costs a
	// Supabase client and a session read.
	const capability = pageCapability(pathname);
	const isOnboarding = pathname.startsWith(ONBOARDING);
	const isLogin = pathname === LOGIN;
	if (!capability && !isOnboarding && !isLogin) return NextResponse.next();

	let res = NextResponse.next({ request });

	const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
		cookies: {
			getAll: () => request.cookies.getAll(),
			setAll: (cookiesToSet) => {
				cookiesToSet.forEach(({ name, value }) =>
					request.cookies.set(name, value),
				);
				res = NextResponse.next({ request });
				cookiesToSet.forEach(({ name, value, options }) =>
					res.cookies.set(name, value, options),
				);
			},
		},
	});

	/** Carries any refreshed session cookies onto the redirect, so the refresh isn't lost. */
	const to = (path: string) => {
		const url = request.nextUrl.clone();
		url.pathname = path;
		url.search = "";
		const redirect = NextResponse.redirect(url);
		for (const c of res.cookies.getAll()) redirect.cookies.set(c);
		return redirect;
	};

	// getSession reads the cookie and only reaches the network when the token has
	// expired, unlike getUser which always round-trips. It does not verify the
	// token — but the permissions read below goes through PostgREST, which does,
	// so a forged cookie resolves to no access rather than to a role.
	const {
		data: { session },
	} = await supabase.auth.getSession();
	if (!session) return isLogin ? res : to(LOGIN);
	if (isLogin) return to("/franchises");

	const access = await resolveAccess(supabase, session.user.id);
	const landing = firstAllowedPage(access);

	// Holding no page means holding no franchise role, which is the only thing
	// onboarding gates on — the finer request status is read by the page itself.
	if (isOnboarding) return landing ? to(landing) : res;
	if (!landing) return to(ONBOARDING);

	// The page gate. Server-side enforcement lives on the endpoints these pages
	// call — this only keeps someone off a screen that would be empty for them,
	// which is why holding the page at any one franchise is enough to pass.
	return canPage(access, capability!) ? res : to(landing);
}

export const config = {
	matcher: [
		"/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
	],
};
