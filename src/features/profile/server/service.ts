import 'server-only'
import { logger } from '@/_lib/logger'
import { profileRepository } from './repository'
import { validateUniqueEmail } from '@/_lib/auth'
import { mapUserToResponse, mapPartialUserToResponse } from '@/_lib/utils/mappers'
import { updateUserComplete } from '@/_lib/utils/user-operations'
import { NotFoundError, ConflictError, ERROR_MESSAGES } from '@beehivesud/beehive-utils/server'
import type { UserProfile } from '../interfaces/userprofile'

export const profileService = {
  async getProfile(userId: string): Promise<UserProfile> {
    logger.info('Fetching user profile', { userId })
    const user = await profileRepository.findById(userId)

    if (!user) {
      logger.warn('User profile not found', { userId })
      throw new NotFoundError(ERROR_MESSAGES.AUTH.USER_NOT_FOUND)
    }

    logger.info('Successfully fetched user profile', { userId })
    return mapUserToResponse(user)
  },

  async updateProfile(
    userId: string,
    data: {
      email?: string
      name?: string
      password?: string
    },
  ): Promise<Partial<UserProfile>> {
    logger.info('Updating user profile', { userId, fields: Object.keys(data) })
    const currentUser = await profileRepository.findById(userId)

    if (!currentUser) {
      logger.warn('User not found for profile update', { userId })
      throw new NotFoundError(ERROR_MESSAGES.AUTH.USER_NOT_FOUND)
    }

    if (data.email) {
      const validation = await validateUniqueEmail(data.email, userId)

      if (!validation.isValid) {
        logger.warn('Profile update failed: email not unique', {
          userId,
        })
        throw new ConflictError(validation.error!)
      }
    }

    const updatedUser = await updateUserComplete(userId, data)

    logger.info('User profile updated successfully', { userId })

    return mapPartialUserToResponse(updatedUser)
  },
}
