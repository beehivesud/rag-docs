import 'server-only'
import { prisma } from './db'
import { hashPassword } from '@beehivesud/beehive-utils/server'
import type { role_type } from '@/generated/prisma/client'

export async function createUserWithRole(
  userData: {
    email: string
    password: string
    name?: string | null
  },
  role: role_type = 'user',
) {
  const passwordHash = await hashPassword(userData.password)

  return prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email: userData.email.toLowerCase(),
        name: userData.name || null,
        role,
      },
    })

    await tx.account.create({
      data: {
        userId: newUser.id,
        accountId: newUser.id,
        providerId: 'credential',
        password: passwordHash,
      },
    })

    return newUser
  })
}

export async function updateUserComplete(
  userId: string,
  data: {
    email?: string
    password?: string
    name?: string
  },
  role?: role_type,
) {
  const passwordHash = data.password ? await hashPassword(data.password) : undefined

  return prisma.$transaction(async (tx) => {
    if (passwordHash) {
      await tx.account.updateMany({
        where: { providerId: 'credential', userId },
        data: { password: passwordHash },
      })
    }

    const updateData: {
      email?: string
      name?: string | null
    } = {}

    if (data.email) updateData.email = data.email.toLowerCase()
    if (data.name !== undefined) updateData.name = data.name || null

    return tx.user.update({
      where: { id: userId },
      data: role ? { ...updateData, role } : updateData,
    })
  })
}
