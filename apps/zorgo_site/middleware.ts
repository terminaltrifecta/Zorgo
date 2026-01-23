import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// List of disabled routes that should redirect to dashboard
const DISABLED_ROUTES = ["/suppliers", "/inventory", "/shifts"];

// ============================================================================
// TEMPORARY FIX: Receipts page is currently defunct
// ============================================================================
// TODO: Remove this redirect once the receipts page is fully functional again
// This prevents users from accessing /receipts via URL and redirects them to /menu
// ============================================================================
const RECEIPTS_REDIRECT_ROUTE = "/receipts";
const RECEIPTS_REDIRECT_TARGET = "/menu";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ============================================================================
  // TEMPORARY FIX: Redirect receipts page to menu
  // ============================================================================
  // This is a temporary measure until the receipts page is no longer defunct.
  // If users try to access /receipts (or any sub-route), redirect them to /menu.
  // ============================================================================
  if (pathname.startsWith(RECEIPTS_REDIRECT_ROUTE)) {
    const url = request.nextUrl.clone();
    url.pathname = RECEIPTS_REDIRECT_TARGET;
    return NextResponse.redirect(url);
  }

  // Check if the pathname starts with any disabled route
  const isDisabledRoute = DISABLED_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  return NextResponse.next();
}

// Configure which routes the middleware should run on
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
};
