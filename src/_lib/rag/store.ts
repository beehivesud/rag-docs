import 'server-only'
import { PgVector } from '@mastra/pg'
import { logger } from '@/_lib/logger'
import { RAG_CONFIG } from './config'

/**
 * Vector store pgvector gestito da Mastra. Apre un proprio pool `pg` verso lo
 * stesso database di Prisma (endpoint POOLED di Neon via DATABASE_URL): `max`
 * basso per non saturare i limiti di connessione insieme al pool di Prisma.
 *
 * Singleton di processo con guard globale come src/_lib/utils/db.ts: in dev il
 * hot-reload non deve creare un nuovo pool a ogni ricompilazione.
 */
const globalForVector = globalThis as unknown as {
  ragVectorStore: PgVector | undefined
  ragIndexReady: Promise<void> | undefined
}

function createVectorStore(): PgVector {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('DATABASE_URL non configurata: il vector store non può connettersi.')
  }
  logger.debug('[rag:store] init PgVector pool', { indexName: RAG_CONFIG.indexName, max: 5 })
  return new PgVector({ id: 'rag', connectionString, max: 5 })
}

export function getVectorStore(): PgVector {
  globalForVector.ragVectorStore ??= createVectorStore()
  return globalForVector.ragVectorStore
}

/**
 * Crea (idempotente) l'indice pgvector con indice ANN HNSW e indici btree sulle
 * chiavi metadata usate dai filtri (user_id, document_id) per rendere veloce lo
 * scoping multi-tenant. Memoizzato: la createIndex parte una sola volta per
 * processo. Va invocata prima del primo upsert/query.
 */
export function ensureIndex(): Promise<void> {
  globalForVector.ragIndexReady ??= createIndexOnce()
  return globalForVector.ragIndexReady
}

async function createIndexOnce(): Promise<void> {
  const t0 = Date.now()
  logger.info('[rag:store] ensuring index', {
    indexName: RAG_CONFIG.indexName,
    dimension: RAG_CONFIG.embedDim,
    metric: 'cosine',
    hnswM: RAG_CONFIG.hnswM,
    hnswEfConstruction: RAG_CONFIG.hnswEfConstruction,
  })
  try {
    await getVectorStore().createIndex({
      indexName: RAG_CONFIG.indexName,
      dimension: RAG_CONFIG.embedDim,
      metric: 'cosine',
      indexConfig: {
        type: 'hnsw',
        hnsw: { m: RAG_CONFIG.hnswM, efConstruction: RAG_CONFIG.hnswEfConstruction },
      },
      metadataIndexes: ['user_id', 'document_id'],
    })
    logger.info('[rag:store] index ready', {
      indexName: RAG_CONFIG.indexName,
      ms: Date.now() - t0,
    })
  } catch (error) {
    // Non memoizzare un fallimento: azzera così il prossimo tentativo riprova
    // (es. blip di connessione al DB) invece di restare bloccato su un errore.
    globalForVector.ragIndexReady = undefined
    logger.error('[rag:store] createIndex fallita', {
      indexName: RAG_CONFIG.indexName,
      error: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}
