import { NextResponse, NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
    const search = request.nextUrl.search
    const isGhostUrl =
        /[?&]page_id=\d+/.test(search) ||
        /[?&]from=/.test(search) ||
        /[?&]ref=/.test(search)

    if (isGhostUrl) {
        return new NextResponse(null, { status: 410 })
    }

    return NextResponse.next()
}

export const config = {
    matcher: '/',
}