import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getCorsOrigin, handlePreflight, withCorsHeaders } from '@/_lib/cors/cors-headers'
import { auth } from '@/_lib/auth/config'

const PUBLIC_ROUTES = ['/', '/login', '/register']
const AUTH_ROUTES = ['/login', '/register']
const PUBLIC_API_ROUTES = ['/api/auth']

const SESSION_COOKIE_NAME = 'better-auth.session_token'

const matchesRoute = (path: string, routes: string[]): boolean =>
  routes.some((route) => path === route || path.startsWith(`${route}/`))

const hasAuthentication = (request: NextRequest): boolean => {
  const hasSessionCookie = request.cookies
    .getAll()
    .some((c) => c.name === SESSION_COOKIE_NAME || c.name === `__Secure-${SESSION_COOKIE_NAME}`)
  if (hasSessionCookie) return true

  const authHeader = request.headers.get('authorization')
  return authHeader?.startsWith('Bearer ') ?? false
}

interface RouteContext {
  request: NextRequest
  path: string
  isApiRoute: boolean
  isAuthenticated: boolean
  isPublicRoute: boolean
  isAuthRoute: boolean
  isPublicApiRoute: boolean
}

const toRouteContext = (request: NextRequest): RouteContext => {
  const path = request.nextUrl.pathname
  return {
    request,
    path,
    isApiRoute: path.startsWith('/api/'),
    isAuthenticated: hasAuthentication(request),
    isPublicRoute: matchesRoute(path, PUBLIC_ROUTES),
    isAuthRoute: matchesRoute(path, AUTH_ROUTES),
    isPublicApiRoute: matchesRoute(path, PUBLIC_API_ROUTES),
  }
}

const redirectTo = (request: NextRequest, pathname: string): NextResponse =>
  NextResponse.redirect(new URL(pathname, request.url))

const unauthorized = (): NextResponse =>
  NextResponse.json({ error: 'Authentication required' }, { status: 401 })

const withCors = (request: NextRequest, response: NextResponse): NextResponse => {
  const origin = getCorsOrigin(request)
  return origin ? withCorsHeaders(response, origin) : response
}

const clearSessionCookies = (response: NextResponse): NextResponse => {
  response.cookies.delete(SESSION_COOKIE_NAME)
  response.cookies.delete(`__Secure-${SESSION_COOKIE_NAME}`)
  return response
}

// Each guard inspects the request and returns a response to short-circuit the
// pipeline, or null to fall through to the next guard.

const preflightGuard = ({ request, isApiRoute }: RouteContext): NextResponse | null => {
  if (!isApiRoute || request.method !== 'OPTIONS') return null
  const origin = getCorsOrigin(request)
  return origin ? handlePreflight(origin) : new NextResponse(null, { status: 204 })
}

const authenticationGuard = (ctx: RouteContext): NextResponse | null => {
  const { request, isApiRoute, isAuthenticated, isPublicRoute, isPublicApiRoute } = ctx
  if (isAuthenticated || isPublicRoute || isPublicApiRoute) return null
  return isApiRoute ? withCors(request, unauthorized()) : redirectTo(request, '/login')
}

const sessionGuard = async (ctx: RouteContext): Promise<NextResponse | null> => {
  const { request, isApiRoute, isAuthenticated, isAuthRoute, isPublicApiRoute } = ctx
  if (!isAuthenticated || isPublicApiRoute) return null

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    return isApiRoute
      ? withCors(request, unauthorized())
      : clearSessionCookies(redirectTo(request, '/login'))
  }

  return isAuthRoute ? redirectTo(request, '/dashboard') : null
}

export async function proxy(request: NextRequest) {
  const ctx = toRouteContext(request)

  const preflight = preflightGuard(ctx)
  if (preflight) return preflight

  const authResponse = authenticationGuard(ctx)
  if (authResponse) return authResponse

  const sessionResponse = await sessionGuard(ctx)
  if (sessionResponse) return sessionResponse

  const response = NextResponse.next()
  return ctx.isApiRoute ? withCors(request, response) : response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
