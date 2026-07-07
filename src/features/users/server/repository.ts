import 'server-only'
import { prisma } from '@/_lib/utils/db'
import type { user } from '@/generated/prisma/client'

export const usersRepository = {
  async findAll(): Promise<user[]> {
    return prisma.user.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    })
  },

  async findById(id: string): Promise<user | null> {
    return prisma.user.findUnique({
      where: { id },
    })
  },

  async delete(id: string): Promise<void> {
    await prisma.user.delete({
      where: { id },
    })
  },
}
