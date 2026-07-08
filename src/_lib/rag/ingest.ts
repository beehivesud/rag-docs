import { embedMany } from 'ai'
import { logger } from '@/_lib/logger'
import { prisma } from '@/_lib/utils/db'
import { RAG_CONFIG } from './config'
import { getEmbeddingModel } from './models'
import { ensureIndex, getVectorStore } from './store'
import { extractDocument } from './extractor'
import { chunkMarkdown } from './chunking'

export interface IngestInput {
  documentId: string
  userId: string
  buffer: Buffer
  filename: string
  mimeType: string
}

/**
 * Pipeline completa di ingest per un documento già creato (status "pending"):
 * estrazione → chunking → embedding (a batch, con throttling per il free tier)
 * → upsert dei chunk nel vector store Mastra. Aggiorna lo stato del documento
 * a "ready" o "failed". Non solleva: l'errore viene persistito su documents.error.
 *
 * È idempotente: elimina prima i vettori già presenti per questo documento, così
 * un re-ingest sostituisce (non duplica) i chunk.
 */
export async function ingestDocument(input: IngestInput): Promise<void> {
  const { documentId, userId, buffer, filename, mimeType } = input
  const t0 = Date.now()
  logger.info('[rag:ingest] start', { documentId, filename, mimeType, bytes: buffer.length })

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

    // Fase 3 — embedding + upsert.
    // embedMany gestisce internamente il batching verso l'API; maxParallelCalls:1
    // serializza le richieste e maxRetries assorbe i 429 con backoff (free tier),
    // senza throttling manuale.
    const tEmbed = Date.now()
    const store = getVectorStore()
    await ensureIndex()

    const { embeddings } = await embedMany({
      model: getEmbeddingModel(),
      values: chunks,
      maxParallelCalls: 1,
      maxRetries: 5,
    })

    // Upsert unico con deleteFilter: elimina in modo ATOMICO i vettori esistenti
    // del documento e reinserisce i nuovi nella stessa transazione (re-ingest
    // idempotente, nessuna finestra senza dati). Il testo del chunk vive in
    // metadata.text; user_id/document_id servono al filtro multi-tenant; gli id
    // deterministici mappano chunk↔record.
    await store.upsert({
      indexName: RAG_CONFIG.indexName,
      vectors: embeddings,
      metadata: chunks.map((text, i) => ({
        user_id: userId,
        document_id: documentId,
        filename,
        chunk_index: i,
        text,
      })),
      ids: chunks.map((_, i) => `${documentId}:${i}`),
      deleteFilter: { document_id: documentId },
    })
    const inserted = embeddings.length
    logger.info('[rag:ingest] 3/3 embedding+storage', {
      documentId,
      chunks: inserted,
      dim: embeddings[0]?.length,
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
