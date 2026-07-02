import { NextResponse, NextRequest } from 'next/server'

function spamQueryParams(search: string): boolean {
    // Use real param names only — substring checks like /[?&]returl/ false-positive on
    // returl_encode, returlsafety, etc., which are common on tracked email links.
    const params = new URLSearchParams(search)
    for (const [key, value] of params) {
        const k = key.toLowerCase()
        if (k === 'returl') return true
        if (k === 'page_id' && /^\d+$/.test(value)) return true
    }
    return false
}


export function middleware(request: NextRequest) {
    const { pathname, search } = request.nextUrl

    // Allow known valid paths regardless of query params
    const validPaths = ['/food-truck', '/catering', '/menu', '/locations']
    if (validPaths.includes(pathname)) {
        return NextResponse.next()
    }

    // WordPress/spam query params → 410 Gone
    if (spamQueryParams(search)) {
        return new NextResponse(null, { status: 410 })
    }

    // WordPress path patterns → 410 Gone
    if (
        /^\/wp-/i.test(pathname) ||
        /^\/xmlrpc\.php/i.test(pathname) ||
        /^\/(category|tag|author)\//i.test(pathname) ||
        /\/feed\/?$/i.test(pathname)
    ) {
        return new NextResponse(null, { status: 410 })
    }

    return NextResponse.next()
}
export const config = {
    // Run on all paths except Next.js internals and known static asset directories
    matcher: ['/((?!_next/static|_next/image|favicon.ico|images/|videos/|fonts/).*)',],
}
