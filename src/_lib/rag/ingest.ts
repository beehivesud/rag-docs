import { logger } from '@/_lib/logger'
import { prisma } from '@/_lib/utils/db'
import { getEmbeddings, RAG_CONFIG } from './models'
import { extractDocument } from './extractor'
import { chunkMarkdown } from './chunking'

export interface IngestInput {
  documentId: string
  userId: string
  buffer: Buffer
  filename: string
  mimeType: string
}

/** Formatta un embedding come literal pgvector: [v1,v2,...] */
function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Pipeline completa di ingest per un documento già creato (status "pending"):
 * estrazione → chunking → embedding (a batch, con throttling per il free tier)
 * → inserimento dei chunk con relativo vettore. Aggiorna lo stato del documento
 * a "ready" o "failed". Non solleva: l'errore viene persistito su documents.error.
 */
export async function ingestDocument(input: IngestInput): Promise<void> {
  const { documentId, userId, buffer, filename, mimeType } = input
  const t0 = Date.now()
  logger.info('[rag:ingest] start', {
    documentId,
    filename,
    mimeType,
    bytes: buffer.length,
  })

  try {
    await prisma.documents.update({
      where: { id: documentId },
      data: { status: 'processing' },
    })

    // Fase 1 — estrazione
    const tExtract = Date.now()
    const { markdown, extractor } = await extractDocument(buffer, mimeType)
    logger.info('[rag:ingest] 1/3 estrazione', {
      documentId,
      extractor,
      chars: markdown.length,
      ms: Date.now() - tExtract,
    })

    // Fase 2 — chunking
    const tChunk = Date.now()
    const chunks = await chunkMarkdown(markdown)
    if (chunks.length === 0) {
      throw new Error('Nessun contenuto testuale estratto dal documento.')
    }
    logger.info('[rag:ingest] 2/3 chunking', {
      documentId,
      chunks: chunks.length,
      avgChars: Math.round(markdown.length / chunks.length),
      ms: Date.now() - tChunk,
    })

    // Fase 3 — embedding (a batch) + inserimento vettori.
    // Si procede a batch invece di un chunk alla volta per ridurre il numero di
    // chiamate all'API di embedding (più economico e più veloce).
    const tEmbed = Date.now()
    const embedder = getEmbeddings()
    const totalBatches = Math.ceil(chunks.length / RAG_CONFIG.embedBatchSize)
    let inserted = 0

    for (let start = 0; start < chunks.length; start += RAG_CONFIG.embedBatchSize) {
      const batchNo = Math.floor(start / RAG_CONFIG.embedBatchSize) + 1
      const batch = chunks.slice(start, start + RAG_CONFIG.embedBatchSize)

      // Una sola chiamata converte l'intero batch di testi nei rispettivi vettori.
      const tBatch = Date.now()
      const vectors = await embedder.embedDocuments(batch)
      logger.debug('[rag:ingest] embedding batch', {
        documentId,
        batch: `${batchNo}/${totalBatches}`,
        size: batch.length,
        dim: vectors[0]?.length,
        ms: Date.now() - tBatch,
      })

      // Persistenza chunk↔vettore. $executeRaw (non l'ORM) perché il tipo `vector`
      // di pgvector non è nativo in Prisma: il literal viene castato a ::vector.
      // chunk_index conserva l'ordine originale nel documento (start + offset nel batch).
      // user_id è denormalizzato sul chunk per il filtro veloce in fase di retrieval.
      for (let i = 0; i < batch.length; i++) {
        await prisma.$executeRaw`
          INSERT INTO document_chunks (id, document_id, user_id, chunk_index, content, embedding, created_at)
          VALUES (
            gen_random_uuid(),
            ${documentId}::uuid,
            ${userId}::uuid,
            ${start + i},
            ${batch[i]},
            ${toVectorLiteral(vectors[i])}::vector,
            now()
          )
        `
      }
      inserted += batch.length

      // Piccola pausa tra i batch per non saturare il free tier Mistral.
      if (start + RAG_CONFIG.embedBatchSize < chunks.length) {
        await sleep(500)
      }
    }
    logger.info('[rag:ingest] 3/3 embedding+storage', {
      documentId,
      chunks: inserted,
      batches: totalBatches,
      ms: Date.now() - tEmbed,
    })

    await prisma.documents.update({
      where: { id: documentId },
      data: { status: 'ready', chunk_count: inserted, extractor, error: null },
    })
    logger.info('[rag:ingest] done', {
      documentId,
      chunks: inserted,
      extractor,
      totalMs: Date.now() - t0,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error('[rag:ingest] failed', { documentId, error: message, ms: Date.now() - t0 })
    await prisma.documents.update({
      where: { id: documentId },
      data: { status: 'failed', error: message },
    })
  }
}
