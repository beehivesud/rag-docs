import 'server-only'
import { logger } from '@/_lib/logger'
import { validateUniqueEmail } from '@/_lib/auth'
import { createUserWithRole } from '@/_lib/utils/user-operations'
import { ConflictError } from '@beehivesud/beehive-utils/server'
import { RegisterInput } from '@/_lib/validations/zod-schemas'
import { RegisterResponse } from '../interfaces/auth'

export const authService = {
  async register(data: RegisterInput): Promise<RegisterResponse> {
    logger.info('User registration attempt', {
      email: data.email,
    })

    const validation = await validateUniqueEmail(data.email)

    if (!validation.isValid) {
      logger.warn('Registration failed: email not unique', {
        email: data.email,
      })
      throw new ConflictError('Unable to complete registration')
    }

    const user = await createUserWithRole(
      {
        email: data.email,
        password: data.password,
        name:
          data.firstName && data.lastName
            ? `${data.firstName} ${data.lastName}`.trim()
            : data.firstName || data.lastName || null,
      },
      'user',
    )

    logger.info('User registered successfully', {
      userId: user.id,
    })

    return {
      message: 'User registered successfully',
      user: {
        id: user.id,
        email: user.email,
      },
    }
  },
}
