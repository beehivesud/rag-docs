/**
 * Migrazione una-tantum dei chunk da `document_chunks` (vecchio store Prisma) al
 * vector store gestito da Mastra (@mastra/pg, tabella "doc_chunks").
 *
 * Perché ri-embeddare dal `content` e non ri-chunkare i file: i file originali
 * NON sono persistiti (l'ingest gira in `after()` e salva solo i chunk). Si
 * riusa quindi il testo già presente in document_chunks.content e lo si
 * ri-embedda con lo stesso modello (mistral-embed, 1024 dim), preservando i dati.
 *
 * ⚠️ ORDINE: eseguire PRIMA di applicare la migration che droppa document_chunks
 * (20260708120000_migrate_chunks_to_mastra). Dopo il drop non c'è più nulla da
 * migrare e i documenti andranno ri-caricati a mano.
 *
 *   pnpm rag:reingest
 */
import 'dotenv/config'
import { embedMany } from 'ai'
import { prisma } from '@/_lib/utils/db'
import { getEmbeddingModel, RAG_CONFIG } from '@/_lib/rag'
import { ensureIndex, getVectorStore } from '@/_lib/rag'

interface OldChunk {
  document_id: string
  user_id: string
  chunk_index: number
  content: string
  filename: string
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function main(): Promise<void> {
  let rows: OldChunk[]
  try {
    rows = await prisma.$queryRaw<OldChunk[]>`
      SELECT c.document_id, c.user_id, c.chunk_index, c.content, d.filename
      FROM document_chunks c
      JOIN documents d ON d.id = c.document_id
      ORDER BY c.document_id, c.chunk_index
    `
  } catch {
    console.log(
      'Tabella document_chunks assente (migration già applicata?): niente da migrare. ' +
        'I documenti esistenti vanno ri-caricati.',
    )
    return
  }

  if (rows.length === 0) {
    console.log('Nessun chunk in document_chunks: niente da migrare.')
    return
  }

  const store = getVectorStore()
  const embeddingModel = getEmbeddingModel()
  await ensureIndex()

  const docIds = [...new Set(rows.map((r) => r.document_id))]
  console.log(`Migrazione di ${rows.length} chunk da ${docIds.length} documenti…`)

  let migrated = 0
  for (let start = 0; start < rows.length; start += RAG_CONFIG.embedBatchSize) {
    const batch = rows.slice(start, start + RAG_CONFIG.embedBatchSize)
    const { embeddings } = await embedMany({
      model: embeddingModel,
      values: batch.map((r) => r.content),
    })

    await store.upsert({
      indexName: RAG_CONFIG.indexName,
      vectors: embeddings,
      metadata: batch.map((r) => ({
        user_id: r.user_id,
        document_id: r.document_id,
        filename: r.filename,
        chunk_index: r.chunk_index,
        text: r.content,
      })),
      ids: batch.map((r) => `${r.document_id}:${r.chunk_index}`),
    })

    migrated += batch.length
    console.log(`  ${migrated}/${rows.length}`)
    if (start + RAG_CONFIG.embedBatchSize < rows.length) await sleep(500)
  }

  console.log(`Fatto: ${migrated} chunk migrati nel vector store Mastra.`)
}

main()
  .catch((err) => {
    console.error('Re-ingest fallito:', err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
