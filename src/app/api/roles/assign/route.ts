import { NextRequest } from 'next/server'
import { assignRoleSchema } from '@/_lib/validations/zod-schemas'
import { handleApiError, successResponse } from '@beehivesud/beehive-utils/server'
import { verifyAdminRole } from '@/_lib/auth/auth-guards'
import { prisma } from '@/_lib/utils/db'
import type { role_type } from '@/generated/prisma/client'

export async function POST(request: NextRequest) {
  try {
    await verifyAdminRole()

    const body = await request.json()
    const validatedData = assignRoleSchema.parse(body)

    await prisma.user.update({
      where: { id: validatedData.userId },
      data: { role: validatedData.roleType as role_type },
    })

    return successResponse({ message: 'Role assigned successfully' })
  } catch (error) {
    return handleApiError(error, 'POST /api/roles/assign')
  }
}
