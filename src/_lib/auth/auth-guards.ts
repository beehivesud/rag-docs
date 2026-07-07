import { auth } from './config'
import { headers } from 'next/headers'
import { UnauthorizedError, ForbiddenError } from '@beehivesud/beehive-utils'

export async function verifyAuthenticated() {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    throw new UnauthorizedError()
  }

  return session
}

export async function verifyAdminRole() {
  const session = await verifyAuthenticated()

  if (session.user.role !== 'admin') {
    throw new ForbiddenError()
  }

  return session
}
