import { after } from 'next/server'
import { verifyAuthenticated } from '@/_lib/auth/auth-guards'
import { logger } from '@/_lib/logger'
import { prisma } from '@/_lib/utils/db'
import { ingestDocument } from '@/_lib/rag'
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

    const documents = await prisma.documents.findMany({
      where: { user_id: session.user.id },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        filename: true,
        mime_type: true,
        status: true,
        error: true,
        chunk_count: true,
        extractor: true,
        created_at: true,
      },
    })

    return successResponse(documents)
  } catch (error) {
    return handleApiError(error, 'GET /api/documents')
  }
}

export async function POST(request: Request) {
  try {
    const session = await verifyAuthenticated()
    const userId = session.user.id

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

    const doc = await prisma.documents.create({
      data: {
        user_id: userId,
        filename: file.name,
        mime_type: mimeType,
        status: 'pending',
      },
      select: {
        id: true,
        filename: true,
        status: true,
        error: true,
        chunk_count: true,
        extractor: true,
        created_at: true,
      },
    })

    logger.info('Documento ricevuto, ingest schedulato', {
      documentId: doc.id,
      filename: file.name,
    })

    // L'ingest (estrazione → chunking → embedding con throttling) può durare
    // ben oltre il timeout della richiesta per i PDF grossi: after() lo esegue
    // a risposta già inviata. Il client vede subito il documento "pending" e ne
    // segue l'avanzamento via polling (useDocuments). La pipeline gestisce i
    // propri errori e aggiorna lo stato del documento, quindi non solleva mai.
    after(() =>
      ingestDocument({
        documentId: doc.id,
        userId,
        buffer,
        filename: file.name,
        mimeType,
      }),
    )

    return successResponse(doc, HTTP_STATUS.CREATED)
  } catch (error) {
    return handleApiError(error, 'POST /api/documents')
  }
}
