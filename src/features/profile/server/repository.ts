import 'server-only'
import { prisma } from '@/_lib/utils/db'
import type { user } from '@/generated/prisma/client'

export const profileRepository = {
  async findById(id: string): Promise<user | null> {
    return prisma.user.findUnique({
      where: { id },
    })
  },
}
