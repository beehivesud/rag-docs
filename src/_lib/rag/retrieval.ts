import 'server-only'
import { logger } from '@/_lib/logger'
import { prisma } from '@/_lib/utils/db'
import { Prisma } from '@/generated/prisma/client'
import { getEmbeddings, RAG_CONFIG } from './models'

export interface RetrievedChunk {
  id: string
  document_id: string
  filename: string
  content: string
  /** Cosine similarity con la query; null se il chunk arriva solo dal ramo full-text. */
  similarity: number | null
}

interface VectorRow {
  id: string
  document_id: string
  filename: string
  content: string
  similarity: number
}

type FtsRow = Omit<VectorRow, 'similarity'>

/** Formatta un embedding come literal pgvector: [v1,v2,...] */
function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}

/**
 * Fragment SQL per lo scoping opzionale a un sottoinsieme di documenti. Vuoto
 * (nessun filtro) quando la lista è assente o vuota → si cerca su tutti i doc
 * dell'utente. Ogni id è castato a ::uuid perché document_id è di tipo uuid.
 */
function documentScopeFilter(documentIds?: string[]): Prisma.Sql {
  if (!documentIds || documentIds.length === 0) return Prisma.empty
  const list = Prisma.join(documentIds.map((id) => Prisma.sql`${id}::uuid`))
  return Prisma.sql`AND c.document_id IN (${list})`
}

/**
 * Ramo vettoriale: ricerca ANN pgvector (indice HNSW, ef_search a runtime).
 * Operatore <=> = cosine distance; similarity = 1 - distanza.
 */
async function vectorSearch(
  userId: string,
  queryVector: string,
  scope: Prisma.Sql,
): Promise<VectorRow[]> {
  return prisma.$transaction(async (tx) => {
    // ef_search vale solo per questa transazione (is_local = true). Passato via
    // set_config perché SET non accetta bind parameter; il valore è già numerico.
    await tx.$executeRaw`SELECT set_config('hnsw.ef_search', ${String(RAG_CONFIG.hnswEfSearch)}, true)`
    // L'ORDER BY sulla cosine distance sfrutta l'indice HNSW e restituisce i
    // vicini più prossimi. Il filtro user_id garantisce l'isolamento.
    return tx.$queryRaw<VectorRow[]>(Prisma.sql`
      SELECT
        c.id,
        c.document_id,
        d.filename,
        c.content,
        1 - (c.embedding <=> ${queryVector}::vector) AS similarity
      FROM document_chunks c
      JOIN documents d ON d.id = c.document_id
      WHERE c.user_id = ${userId}::uuid
        AND c.embedding IS NOT NULL
        ${scope}
      ORDER BY c.embedding <=> ${queryVector}::vector
      LIMIT ${RAG_CONFIG.retrieveK}
    `)
  })
}

/**
 * Ramo lessicale: full-text search Postgres sull'indice GIN a espressione.
 * Config 'simple' (niente stemming né stopword): questo ramo serve i match
 * esatti — codici, sigle, nomi propri — che l'embedding tende a perdere; la
 * semantica resta al ramo vettoriale. websearch_to_tsquery accetta la query
 * così com'è digitata senza rischi di sintassi tsquery non valida.
 */
async function fullTextSearch(userId: string, query: string, scope: Prisma.Sql): Promise<FtsRow[]> {
  return prisma.$queryRaw<FtsRow[]>(Prisma.sql`
    SELECT
      c.id,
      c.document_id,
      d.filename,
      c.content
    FROM document_chunks c
    JOIN documents d ON d.id = c.document_id
    WHERE c.user_id = ${userId}::uuid
      AND to_tsvector('simple', c.content) @@ websearch_to_tsquery('simple', ${query})
      ${scope}
    ORDER BY ts_rank_cd(to_tsvector('simple', c.content), websearch_to_tsquery('simple', ${query})) DESC
    LIMIT ${RAG_CONFIG.retrieveK}
  `)
}

/**
 * Hybrid retrieval, SEMPRE filtrato per user_id: un utente recupera solo i
 * chunk dei propri documenti. Con `documentIds` la ricerca è ulteriormente
 * ristretta a quei documenti (scope della conversazione).
 *  1. embedding della query
 *  2. in parallelo: ricerca vettoriale (HNSW) + full-text (GIN), top `retrieveK` ciascuna
 *  3. ramo vettoriale filtrato per soglia `minSimilarity`
 *  4. fusione con Reciprocal Rank Fusion, i migliori `finalK` chunk
 */
export async function retrieveChunks(
  userId: string,
  query: string,
  documentIds?: string[],
): Promise<RetrievedChunk[]> {
  const embedder = getEmbeddings()
  const scope = documentScopeFilter(documentIds)

  // 1. La domanda va portata nello stesso spazio vettoriale dei chunk indicizzati.
  const tEmbed = Date.now()
  const queryVector = toVectorLiteral(await embedder.embedQuery(query))
  const embedMs = Date.now() - tEmbed

  // 2. I due rami sono indipendenti: partono insieme.
  const tSearch = Date.now()
  const [vectorRows, ftsRows] = await Promise.all([
    vectorSearch(userId, queryVector, scope),
    fullTextSearch(userId, query, scope),
  ])
  const searchMs = Date.now() - tSearch

  // 3. Solo il ramo vettoriale ha una soglia di rumore: chi matcha i termini
  //    esatti nel ramo full-text è pertinente per costruzione.
  const vectorLeg = vectorRows.filter((r) => r.similarity >= RAG_CONFIG.minSimilarity)

  // 4. Reciprocal Rank Fusion: score = Σ 1/(rrfK + rank). Combina le due
  //    classifiche usando solo le posizioni, senza dover normalizzare punteggi
  //    eterogenei (cosine vs ts_rank). Un chunk presente in entrambi i rami
  //    somma i due contributi e sale.
  const fused = new Map<string, { chunk: RetrievedChunk; score: number }>()
  vectorLeg.forEach((row, rank) => {
    fused.set(row.id, { chunk: row, score: 1 / (RAG_CONFIG.rrfK + rank + 1) })
  })
  ftsRows.forEach((row, rank) => {
    const score = 1 / (RAG_CONFIG.rrfK + rank + 1)
    const existing = fused.get(row.id)
    fused.set(
      row.id,
      existing
        ? { ...existing, score: existing.score + score }
        : { chunk: { ...row, similarity: null }, score },
    )
  })

  const results = [...fused.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, RAG_CONFIG.finalK)
    .map((f) => f.chunk)

  const topSimilarity = vectorLeg[0] ? Number(vectorLeg[0].similarity.toFixed(4)) : null
  logger.info('[rag:retrieve]', {
    userId,
    query: query.slice(0, 80),
    scopedDocuments: documentIds?.length ?? 0,
    vectorFound: vectorRows.length,
    vectorKept: vectorLeg.length,
    ftsFound: ftsRows.length,
    returned: results.length,
    minSimilarity: RAG_CONFIG.minSimilarity,
    topSimilarity,
    sources: [...new Set(results.map((r) => r.filename))],
    embedMs,
    searchMs,
  })

  return results
}
