'use client'

import { authClient } from '@/_lib/auth/client'

export function useSession() {
  const { data, isPending } = authClient.useSession()

  const authStatus = data ? 'authenticated' : 'unauthenticated'

  return {
    session: data,
    user: data?.user ?? null,
    status: isPending ? 'loading' : authStatus,
    isLoading: isPending,
    isAuthenticated: !!data,
    isUnauthenticated: !data && !isPending,
  }
}
