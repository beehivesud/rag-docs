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

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await verifyAuthenticated()

    const { id } = await params
    const documentId = uuidSchema.parse(id)

    // deleteMany con user_id: nega implicitamente la cancellazione di documenti
    // altrui (count 0 → 404). I chunk spariscono per ON DELETE CASCADE.
    const { count } = await prisma.documents.deleteMany({
      where: { id: documentId, user_id: session.user.id },
    })

    if (count === 0) {
      return errorResponse('Documento non trovato', HTTP_STATUS.NOT_FOUND)
    }

    return successResponse({ id: documentId, deleted: true })
  } catch (error) {
    return handleApiError(error, 'DELETE /api/documents/[id]')
  }
}
