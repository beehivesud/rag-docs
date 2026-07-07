import { NextRequest } from 'next/server'
import { updateUserSchema, userIdSchema } from '@/_lib/validations/zod-schemas'
import { handleApiError, successResponse } from '@beehivesud/beehive-utils/server'
import { verifyAdminRole } from '@/_lib/auth/auth-guards'
import { usersService } from '@/features/users/server/service'

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await verifyAdminRole()
    const { id } = await params
    const validatedId = userIdSchema.parse(id)
    const user = await usersService.getUserById(validatedId)
    return successResponse(user)
  } catch (error) {
    return handleApiError(error, 'GET /api/users/[id]')
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await verifyAdminRole()
    const { id } = await params
    const validatedId = userIdSchema.parse(id)
    const body = await request.json()
    const validatedData = updateUserSchema.parse(body)
    const result = await usersService.updateUser(validatedId, validatedData)
    return successResponse(result)
  } catch (error) {
    return handleApiError(error, 'PUT /api/users/[id]')
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await verifyAdminRole()
    const { id } = await params
    const validatedId = userIdSchema.parse(id)
    const result = await usersService.deleteUser(validatedId, session.user.id)
    return successResponse(result)
  } catch (error) {
    return handleApiError(error, 'DELETE /api/users/[id]')
  }
}
