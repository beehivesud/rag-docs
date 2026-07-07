import { verifyAuthenticated } from '@/_lib/auth/auth-guards'
import { prisma } from '@/_lib/utils/db'
import {
  errorResponse,
  successResponse,
  handleApiError,
  HTTP_STATUS,
} from '@beehivesud/beehive-utils/server'
import { uuidSchema } from '@beehivesud/beehive-utils'

export const runtime = 'nodejs'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await verifyAuthenticated()

    const { id } = await params
    const conversationId = uuidSchema.parse(id)

    const conversation = await prisma.conversations.findFirst({
      where: { id: conversationId, user_id: session.user.id },
      select: {
        id: true,
        title: true,
        created_at: true,
        updated_at: true,
        messages: {
          orderBy: { created_at: 'asc' },
          select: {
            id: true,
            role: true,
            content: true,
            sources: true,
            created_at: true,
          },
        },
        // Scope: documenti a cui è ristretta la conversazione (vuoto = tutti).
        // Serve alla UI per ripristinare la selezione al caricamento.
        documents: { select: { document_id: true } },
      },
    })

    if (!conversation) {
      return errorResponse('Conversazione non trovata', HTTP_STATUS.NOT_FOUND)
    }

    const { documents, ...rest } = conversation
    return successResponse({
      ...rest,
      scopedDocumentIds: documents.map((d) => d.document_id),
    })
  } catch (error) {
    return handleApiError(error, 'GET /api/conversations/[id]')
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await verifyAuthenticated()

    const { id } = await params
    const conversationId = uuidSchema.parse(id)

    const { count } = await prisma.conversations.deleteMany({
      where: { id: conversationId, user_id: session.user.id },
    })

    if (count === 0) {
      return errorResponse('Conversazione non trovata', HTTP_STATUS.NOT_FOUND)
    }

    return successResponse({ id: conversationId, deleted: true })
  } catch (error) {
    return handleApiError(error, 'DELETE /api/conversations/[id]')
  }
}
