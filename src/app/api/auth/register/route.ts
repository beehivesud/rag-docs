import { NextRequest } from 'next/server'
import { logger } from '@/_lib/logger'
import { registerSchema } from '@/_lib/validations/zod-schemas'
import { authService } from '@/features/auth/server/service'
import { handleApiError, successResponse, HTTP_STATUS } from '@beehivesud/beehive-utils/server'

export async function POST(request: NextRequest) {
  logger.info('POST /api/auth/register - Registration request')

  try {
    const body = await request.json()
    const validatedData = registerSchema.parse(body)

    logger.info('Registration validation passed', {
      email: validatedData.email,
    })

    const result = await authService.register(validatedData)

    logger.info('Registration completed successfully', {
      userId: result.user.id,
    })

    return successResponse(result, HTTP_STATUS.CREATED)
  } catch (error) {
    logger.error('Registration failed', error instanceof Error ? error.message : 'Unknown error')
    return handleApiError(error, 'POST /api/auth/register')
  }
}
