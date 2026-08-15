import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
    const pathname = request.nextUrl.pathname

    const publicRoutes = ['/login', '/manifest.json', '/repairs/request', '/test-route']
    const publicPrefixes = ['/api', '/_next', '/images', '/favicon.ico', '/logs/update', '/tasks/share']

    const isPublic = publicRoutes.includes(pathname) || publicPrefixes.some(prefix => pathname.startsWith(prefix))

    if (isPublic) {
        return NextResponse.next()
    }

    // Check custom cookie set on client login
    const isAuth = request.cookies.has('firebaseAuth')

    if (!isAuth && !isPublic) {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        url.searchParams.set('redirect', pathname)
        return NextResponse.redirect(url)
    }

    return NextResponse.next()
}
