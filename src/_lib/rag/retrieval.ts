import 'server-only'
import { embed } from 'ai'
import { rerankWithScorer } from '@mastra/rag'
import type { QueryResult } from '@mastra/core/vector'
import { logger } from '@/_lib/logger'
import { RAG_CONFIG } from './config'
import { getEmbeddingModel, getRerankScorer } from './models'
import { ensureIndex, getVectorStore } from './store'

export interface RetrievedChunk {
  id: string
  document_id: string
  filename: string
  content: string
  /** Cosine similarity con la query (score del vector store). */
  similarity: number | null
}

/**
 * Retrieval vettoriale, SEMPRE filtrato per user_id: un utente recupera solo i
 * chunk dei propri documenti. Con `documentIds` la ricerca è ulteriormente
 * ristretta a quei documenti (scope della conversazione). Il filtro è imposto
 * qui lato server e non è sovrascrivibile dal chiamante/modello.
 *
 *  1. embedding della query
 *  2. ricerca ANN pgvector (HNSW) con soglia minScore, filtrata per tenant
 *  3. i migliori `finalK` chunk
 */
export async function retrieveChunks(
  userId: string,
  query: string,
  documentIds?: string[],
): Promise<RetrievedChunk[]> {
  await ensureIndex()

  // 1. La domanda va portata nello stesso spazio vettoriale dei chunk indicizzati.
  const tEmbed = Date.now()
  const { embedding } = await embed({ model: getEmbeddingModel(), value: query })
  const embedMs = Date.now() - tEmbed

  // 2. Filtro multi-tenant obbligatorio (+ scope opzionale della conversazione).
  const hasScope = Boolean(documentIds && documentIds.length > 0)
  logger.debug('[rag:retrieve] querying', {
    userId,
    indexName: RAG_CONFIG.indexName,
    topK: RAG_CONFIG.retrieveK,
    minScore: RAG_CONFIG.minSimilarity,
    ef: RAG_CONFIG.efSearch,
    scopedDocuments: hasScope ? documentIds!.length : 0,
  })
  const tSearch = Date.now()
  const results = await getVectorStore().query({
    indexName: RAG_CONFIG.indexName,
    queryVector: embedding,
    topK: RAG_CONFIG.retrieveK,
    minScore: RAG_CONFIG.minSimilarity,
    ef: RAG_CONFIG.efSearch,
    filter: {
      user_id: userId,
      ...(hasScope ? { document_id: { $in: documentIds } } : {}),
    },
  })
  const searchMs = Date.now() - tSearch

  // 3. Reranking opzionale: riordina i top candidati con l'LLM-scorer (riusa il
  //    modello Mistral). Una chiamata LLM PER candidato → limitato a rerankInputK.
  //    Se fallisce (es. rate limit free tier) si torna all'ordine vettoriale.
  let ranked: QueryResult[] = results
  let reranked = false
  const tRerank = Date.now()
  if (RAG_CONFIG.rerankEnabled && results.length > RAG_CONFIG.finalK) {
    try {
      const out = await rerankWithScorer({
        results: results.slice(0, RAG_CONFIG.rerankInputK),
        query,
        scorer: getRerankScorer(),
        options: { topK: RAG_CONFIG.finalK },
      })
      ranked = out.map((r) => r.result)
      reranked = true
    } catch (error) {
      logger.warn('[rag:rerank] fallito, uso ordine vettoriale', {
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  const rerankMs = reranked ? Date.now() - tRerank : 0

  const chunks: RetrievedChunk[] = ranked.slice(0, RAG_CONFIG.finalK).map((r) => ({
    id: r.id,
    document_id: String(r.metadata?.document_id ?? ''),
    filename: String(r.metadata?.filename ?? ''),
    content: String(r.metadata?.text ?? ''),
    similarity: r.score,
  }))

  logger.info('[rag:retrieve]', {
    userId,
    query: query.slice(0, 80),
    scopedDocuments: documentIds?.length ?? 0,
    found: results.length,
    returned: chunks.length,
    minSimilarity: RAG_CONFIG.minSimilarity,
    reranked,
    topSimilarity: chunks[0] ? Number(chunks[0].similarity?.toFixed(4)) : null,
    sources: [...new Set(chunks.map((c) => c.filename))],
    embedMs,
    searchMs,
    rerankMs,
  })

  return chunks
}
