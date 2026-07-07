import { NextRequest } from 'next/server'
import { removeRoleSchema } from '@/_lib/validations/zod-schemas'
import { handleApiError, successResponse } from '@beehivesud/beehive-utils/server'
import { ForbiddenError } from '@beehivesud/beehive-utils'
import { verifyAdminRole } from '@/_lib/auth/auth-guards'
import { prisma } from '@/_lib/utils/db'

export async function POST(request: NextRequest) {
  try {
    const session = await verifyAdminRole()

    const body = await request.json()
    const validatedData = removeRoleSchema.parse(body)

    if (session.user.id === validatedData.userId && validatedData.roleType === 'admin') {
      throw new ForbiddenError('Cannot remove your own admin role')
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: validatedData.userId },
    })

    if (!targetUser || targetUser.role !== validatedData.roleType) {
      return handleApiError(new Error('User does not have this role'), 'POST /api/roles/remove')
    }

    await prisma.user.update({
      where: { id: validatedData.userId },
      data: { role: 'user' },
    })

    return successResponse({ message: 'Role removed successfully' })
  } catch (error) {
    return handleApiError(error, 'POST /api/roles/remove')
  }
}
