import { after } from 'next/server'
import { verifyAuthenticated } from '@/_lib/auth/auth-guards'
import { ingestDocument } from '@/_lib/rag'
import { documentsService } from '@/features/documents/server/service'
import {
  errorResponse,
  successResponse,
  handleApiError,
  HTTP_STATUS,
} from '@beehivesud/beehive-utils/server'

// pdf-parse e Buffer richiedono il runtime Node.
export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_BYTES = 20 * 1024 * 1024 // 20 MB
const ALLOWED = new Set(['application/pdf', 'text/plain', 'text/markdown', 'text/csv'])

export async function GET() {
  try {
    const session = await verifyAuthenticated()
    const documents = await documentsService.listDocuments(session.user.id)
    return successResponse(documents)
  } catch (error) {
    return handleApiError(error, 'GET /api/documents')
  }
}

export async function POST(request: Request) {
  try {
    const session = await verifyAuthenticated()

    // Validazione al confine HTTP (il file non è validabile con Zod).
    const formData = await request.formData()
    const file = formData.get('file')
    if (!(file instanceof File)) {
      return errorResponse("Campo 'file' mancante", HTTP_STATUS.BAD_REQUEST)
    }
    const mimeType = file.type || 'application/octet-stream'
    if (!ALLOWED.has(mimeType)) {
      return errorResponse(`Tipo non supportato: ${mimeType}`, HTTP_STATUS.UNPROCESSABLE_ENTITY)
    }
    if (file.size > MAX_BYTES) {
      return errorResponse('File troppo grande (max 20 MB)', HTTP_STATUS.UNPROCESSABLE_ENTITY)
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const { doc, ingestInput } = await documentsService.createForIngest({
      userId: session.user.id,
      buffer,
      filename: file.name,
      mimeType,
    })

    // L'ingest (estrazione → chunking → embedding) può durare oltre il timeout
    // della richiesta: after() lo esegue a risposta già inviata. Il client vede
    // subito il documento "pending" e ne segue l'avanzamento via polling. La
    // pipeline gestisce i propri errori e non solleva mai.
    after(() => ingestDocument(ingestInput))

    return successResponse(doc, HTTP_STATUS.CREATED)
  } catch (error) {
    return handleApiError(error, 'POST /api/documents')
  }
}
