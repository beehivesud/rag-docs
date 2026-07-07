'use client'

import { useSession } from './useSession'

export function useRole() {
  const { user } = useSession()
  const role = user?.role ?? null

  return {
    role,
    hasRole: (r: string) => role === r,
    isAdmin: () => role === 'admin',
    isUser: () => role === 'user',
  }
}
