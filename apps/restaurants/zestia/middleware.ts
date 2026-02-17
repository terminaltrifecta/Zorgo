import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl

    // Serve root
    if (pathname === '/') {
        return NextResponse.rewrite(new URL('/index.html', request.url))
    }

    // Serve /path/ -> /path/index.html
    if (!pathname.includes('.')) {
        return NextResponse.rewrite(
            new URL(`${pathname.replace(/\/$/, '')}/index.html`, request.url)
        )
    }
}

export const config = {
    matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}