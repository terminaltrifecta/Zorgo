import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// List of disabled routes that should redirect to dashboard
const DISABLED_ROUTES = ["/suppliers", "/inventory", "/shifts"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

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
