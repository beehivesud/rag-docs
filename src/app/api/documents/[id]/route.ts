import { verifyAuthenticated } from '@/_lib/auth/auth-guards'
import { documentsService } from '@/features/documents/server/service'
import { successResponse, handleApiError } from '@beehivesud/beehive-utils/server'
import { uuidSchema } from '@beehivesud/beehive-utils'

export const runtime = 'nodejs'

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await verifyAuthenticated()
    const { id } = await params
    const documentId = uuidSchema.parse(id)

    // Elimina i vettori del documento (nel vector store) e poi la riga Prisma;
    // 404 se non esiste o non è dell'utente.
    await documentsService.deleteDocument({ userId: session.user.id, id: documentId })

    return successResponse({ id: documentId, deleted: true })
  } catch (error) {
    return handleApiError(error, 'DELETE /api/documents/[id]')
  }
}
