import { NextResponse, NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
    const { pathname, search } = request.nextUrl

    // WordPress/spam query params → 410 Gone
    if (
        /[?&]page_id=\d+/.test(search) ||
        /[?&]from=/.test(search) ||
        /[?&]ref=/.test(search) ||
        /[?&]redirect_to=/.test(search) ||
        /[?&]returl/.test(search) ||
        /[?&]utm_/.test(search)
    ) {
        return new NextResponse(null, { status: 410 })
    }

    // WordPress path patterns → 410 Gone
    if (
        /^\/wp-/i.test(pathname) ||
        /^\/xmlrpc\.php/i.test(pathname) ||
        /^\/(category|tag|author)\//i.test(pathname) ||
        /\/feed\/?$/i.test(pathname) ||
        /^\/index\.html?$/i.test(pathname)
    ) {
        return new NextResponse(null, { status: 410 })
    }

    return NextResponse.next()
}

export const config = {
    // Run on all paths except Next.js internals and known static asset directories
    matcher: ['/((?!_next/static|_next/image|favicon.ico|images/|videos/|fonts/).*)',],
}