import { NextRequest } from 'next/server'
import { logger } from '@/_lib/logger'
import { createUserSchema } from '@/_lib/validations/zod-schemas'
import { handleApiError, successResponse, HTTP_STATUS } from '@beehivesud/beehive-utils/server'
import { verifyAdminRole } from '@/_lib/auth/auth-guards'
import { usersService } from '@/features/users/server/service'

export async function GET() {
  logger.info('GET /api/users - Fetching all users')

  try {
    await verifyAdminRole()
    const users = await usersService.getAllUsers()

    logger.info('Successfully fetched users', { count: users.length })

    return successResponse(users)
  } catch (error) {
    logger.error('Failed to fetch users')
    return handleApiError(error, 'GET /api/users')
  }
}

export async function POST(request: NextRequest) {
  logger.info('POST /api/users - Creating new user')

  try {
    await verifyAdminRole()
    const body = await request.json()
    const validatedData = createUserSchema.parse(body)

    logger.info('User creation validation passed', {
      email: validatedData.email,
    })

    const result = await usersService.createUser(validatedData)

    logger.info('User created successfully', { userId: result.user.id })

    return successResponse(result, HTTP_STATUS.CREATED)
  } catch (error) {
    logger.error('Failed to create user')
    return handleApiError(error, 'POST /api/users')
  }
}
