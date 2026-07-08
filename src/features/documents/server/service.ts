import 'server-only'
import { logger } from '@/_lib/logger'
import { NotFoundError } from '@beehivesud/beehive-utils/server'
import { ensureIndex, getVectorStore, RAG_CONFIG, type IngestInput } from '@/_lib/rag'
import { documentsRepository, type DocumentSummary } from './repository'

/**
 * Logica applicativa dei documenti. La validazione del file (tipo/dimensione) è
 * al confine HTTP nel route handler; qui si assume input già validato.
 */
export const documentsService = {
  async listDocuments(userId: string): Promise<DocumentSummary[]> {
    return documentsRepository.findManyByUser(userId)
  },

  /**
   * Crea il record documento (status "pending") e prepara l'input di ingest. Lo
   * scheduling dell'ingest (`after()`) resta nel route handler perché è un
   * concetto legato al ciclo di vita della richiesta HTTP.
   */
  async createForIngest(input: {
    userId: string
    buffer: Buffer
    filename: string
    mimeType: string
  }): Promise<{ doc: DocumentSummary; ingestInput: IngestInput }> {
    const doc = await documentsRepository.create({
      userId: input.userId,
      filename: input.filename,
      mimeType: input.mimeType,
    })
    logger.info('Documento ricevuto, ingest schedulato', {
      documentId: doc.id,
      filename: input.filename,
    })
    return {
      doc,
      ingestInput: {
        documentId: doc.id,
        userId: input.userId,
        buffer: input.buffer,
        filename: input.filename,
        mimeType: input.mimeType,
      },
    }
  },

  /**
   * Elimina un documento: prima i vettori nel vector store (filtrati anche per
   * user_id → no-op sicuro se non di proprietà, nessun vettore orfano), poi la
   * riga Prisma. 404 se il documento non esiste o non è dell'utente.
   */
  async deleteDocument(input: { userId: string; id: string }): Promise<void> {
    await ensureIndex()
    await getVectorStore().deleteVectors({
      indexName: RAG_CONFIG.indexName,
      filter: { document_id: input.id, user_id: input.userId },
    })

    const count = await documentsRepository.deleteByIdAndUser(input.id, input.userId)
    if (count === 0) throw new NotFoundError('Documento non trovato')
  },
}
