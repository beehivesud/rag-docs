import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getAllowedOrigins } from './allowed-origins'

const CORS_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
const CORS_HEADERS = 'Content-Type, Authorization'
const CORS_MAX_AGE = '86400'

export const getCorsOrigin = (request: NextRequest): string | null => {
  const origin = request.headers.get('origin')
  if (!origin) return null

  if (getAllowedOrigins().includes(origin)) return origin

  return null
}

const applyCorsHeaders = (response: NextResponse, origin: string): NextResponse => {
  response.headers.set('Access-Control-Allow-Origin', origin)
  response.headers.set('Access-Control-Allow-Methods', CORS_METHODS)
  response.headers.set('Access-Control-Allow-Headers', CORS_HEADERS)
  response.headers.set('Access-Control-Allow-Credentials', 'true')
  return response
}

export const withCorsHeaders = applyCorsHeaders

export const handlePreflight = (origin: string): NextResponse => {
  const response = applyCorsHeaders(new NextResponse(null, { status: 204 }), origin)
  response.headers.set('Access-Control-Max-Age', CORS_MAX_AGE)
  return response
}
