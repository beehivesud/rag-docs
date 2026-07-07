import { prisma } from '../utils/db'

export async function validateUniqueEmail(
  email: string,
  excludeUserId?: string,
): Promise<{ isValid: boolean; error?: string }> {
  const existingUser = await prisma.user.findFirst({
    where: {
      email: email.toLowerCase(),
      ...(excludeUserId && { NOT: { id: excludeUserId } }),
    },
  })

  if (!existingUser) {
    return { isValid: true }
  }

  return { isValid: false, error: 'Email already in use' }
}
