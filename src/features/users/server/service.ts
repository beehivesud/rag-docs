import 'server-only'
import { logger } from '@/_lib/logger'
import { usersRepository } from './repository'
import { validateUniqueEmail } from '@/_lib/auth'
import { mapUserToResponse } from '@/_lib/utils/mappers'
import { createUserWithRole, updateUserComplete } from '@/_lib/utils/user-operations'
import {
  NotFoundError,
  ConflictError,
  ForbiddenError,
  ERROR_MESSAGES,
} from '@beehivesud/beehive-utils/server'
import type { User, MutationResponse, DeleteResponse } from '../interfaces/user'
import type { role_type } from '@/generated/prisma/client'

export const usersService = {
  async getAllUsers(): Promise<User[]> {
    logger.info('Fetching all users')
    const users = await usersRepository.findAll()
    logger.info('Successfully fetched users', { count: users.length })
    return users.map(mapUserToResponse)
  },

  async getUserById(id: string): Promise<User> {
    logger.info('Fetching user by ID', { userId: id })
    const user = await usersRepository.findById(id)

    if (!user) {
      logger.warn('User not found', { userId: id })
      throw new NotFoundError(ERROR_MESSAGES.AUTH.USER_NOT_FOUND)
    }

    logger.info('Successfully fetched user', { userId: id })
    return mapUserToResponse(user)
  },

  async createUser(data: {
    email: string
    password: string
    name?: string
    role: string
  }): Promise<MutationResponse> {
    logger.info('Creating new user', {
      email: data.email,
    })

    const validation = await validateUniqueEmail(data.email)

    if (!validation.isValid) {
      logger.warn('User creation failed: email not unique', {
        email: data.email,
      })
      throw new ConflictError(validation.error!)
    }

    const user = await createUserWithRole(
      {
        email: data.email,
        password: data.password,
        name: data.name,
      },
      (data.role as role_type) || 'user',
    )

    logger.info('User created successfully', {
      userId: user.id,
    })

    return {
      message: 'User created successfully',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    }
  },

  async updateUser(
    id: string,
    data: {
      email?: string
      password?: string
      name?: string
      role?: string
    },
  ): Promise<MutationResponse> {
    logger.info('Updating user', { userId: id, fields: Object.keys(data) })

    const existingUser = await usersRepository.findById(id)

    if (!existingUser) {
      logger.warn('User not found for update', { userId: id })
      throw new NotFoundError(ERROR_MESSAGES.AUTH.USER_NOT_FOUND)
    }

    if (data.email) {
      const validation = await validateUniqueEmail(data.email, id)

      if (!validation.isValid) {
        logger.warn('User update failed: email not unique', {
          userId: id,
        })
        throw new ConflictError(validation.error!)
      }
    }

    const role = data.role ? (data.role as role_type) : undefined
    const user = await updateUserComplete(id, data, role)

    logger.info('User updated successfully', { userId: user.id })

    return {
      message: 'User updated successfully',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    }
  },

  async deleteUser(id: string, requesterId: string): Promise<DeleteResponse> {
    logger.info('Deleting user', { userId: id, requesterId })

    const user = await usersRepository.findById(id)

    if (!user) {
      logger.warn('User not found for deletion', { userId: id })
      throw new NotFoundError(ERROR_MESSAGES.AUTH.USER_NOT_FOUND)
    }

    if (requesterId === id) {
      logger.warn('User attempted to delete own account', { userId: id })
      throw new ForbiddenError('Cannot delete your own account')
    }

    await usersRepository.delete(id)

    logger.info('User deleted successfully', {
      userId: id,
      deletedBy: requesterId,
    })

    return {
      message: 'User deleted successfully',
    }
  },
}
