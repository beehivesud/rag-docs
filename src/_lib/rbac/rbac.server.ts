import { cache } from 'react'
import { redirect } from 'next/navigation'
import { auth } from '@/_lib/auth/config'
import { headers } from 'next/headers'

// Wrapped in React.cache so multiple guards/layouts in the same request
// resolve the session once instead of hitting Better Auth repeatedly.
const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() })
})

// Page-level guards: redirect (not throw) so they compose directly inside
// Server Component layouts. `redirect` returns `never`, so callers get a
// session narrowed to non-null after the guard.
export async function requireSession() {
  const session = await getSession()
  if (!session) {
    redirect('/login')
  }
  return session
}

export async function requireAdminPage() {
  const session = await requireSession()
  if (session.user.role !== 'admin') {
    redirect('/dashboard')
  }
  return session
}
