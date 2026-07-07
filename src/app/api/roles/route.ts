import { handleApiError, successResponse } from '@beehivesud/beehive-utils/server'
import { verifyAdminRole } from '@/_lib/auth/auth-guards'
import { prisma } from '@/_lib/utils/db'

export async function GET() {
  try {
    await verifyAdminRole()

    const roleCounts = await prisma.user.groupBy({
      by: ['role'],
      _count: { role: true },
    })

    const roles = roleCounts.map((r) => ({
      type: r.role,
      usersCount: r._count.role,
    }))

    return successResponse(roles)
  } catch (error) {
    return handleApiError(error, 'GET /api/roles')
  }
}
