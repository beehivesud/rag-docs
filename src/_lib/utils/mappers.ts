import 'server-only'
import type { user } from '@/generated/prisma/client'

export interface BaseUserResponse {
  id: string
  email: string
  name: string | null
  role: string
  createdAt: Date | string
}

export function mapUserToResponse(dbUser: user): BaseUserResponse {
  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    createdAt: dbUser.createdAt,
  }
}

export function mapPartialUserToResponse(dbUser: {
  id: string
  email: string
  name?: string | null
  role?: string
  createdAt?: Date | string
}): Partial<BaseUserResponse> {
  const response: Partial<BaseUserResponse> = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
  }

  if (dbUser.createdAt) {
    response.createdAt = dbUser.createdAt
  }

  if (dbUser.role) {
    response.role = dbUser.role
  }

  return response
}
