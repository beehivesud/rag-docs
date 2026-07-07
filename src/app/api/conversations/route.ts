import { verifyAuthenticated } from '@/_lib/auth/auth-guards'
import { prisma } from '@/_lib/utils/db'
import { successResponse, handleApiError } from '@beehivesud/beehive-utils/server'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const session = await verifyAuthenticated()

    const conversations = await prisma.conversations.findMany({
      where: { user_id: session.user.id },
      orderBy: { updated_at: 'desc' },
      select: {
        id: true,
        title: true,
        created_at: true,
        updated_at: true,
        _count: { select: { messages: true } },
      },
    })

    return successResponse(conversations)
  } catch (error) {
    return handleApiError(error, 'GET /api/conversations')
  }
}
