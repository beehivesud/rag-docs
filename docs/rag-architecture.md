# RAG Architecture

Retrieval-Augmented Generation chat over user-uploaded documents. All code lives in
`src/_lib/rag/` with a single public barrel (`index.ts`); the API surface is consumed by
`src/app/api/chat/route.ts` and `src/app/api/documents/*`.

## Stack

| Concern                     | Technology                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| Chunking                    | **Mastra** `@mastra/rag` (`MDocument.chunk`)                                                      |
| Vector store                | **Mastra** `@mastra/pg` `PgVector` (pgvector + HNSW)                                              |
| Embeddings / chat / rewrite | **Vercel AI SDK** `ai` (`embed`, `embedMany`, `generateText`, `streamText`) via `@ai-sdk/mistral` |
| PDF extraction (OCR)        | **Mistral** Document/OCR (`@mistralai/mistralai`) with `pdf-parse` fallback                       |
| Reranking (optional)        | **Mastra** `rerankWithScorer` + `MastraAgentRelevanceScorer` (reuses the Mistral chat model)      |

Relational data (documents, conversations, messages, per-conversation scope) stays in
**Prisma/Postgres**. Only the chunk vectors live in the Mastra-managed store.

## Data model

- **Prisma** (`prisma/schema.prisma`): `documents` (upload + status machine + `chunk_count`),
  `conversations`, `messages` (with `sources` JSONB), `conversation_documents` (retrieval scope).
  All FK to Better Auth `user` with `ON DELETE CASCADE`.
- **Mastra vector store**: table `doc_chunks` (managed by `PgVector`, created at runtime by
  `ensureIndex()` — NOT a Prisma migration). Columns: `vector_id`, `embedding vector(1024)`,
  `metadata jsonb`. The chunk **text lives in `metadata.text`** (no dedicated column). Metadata also
  carries `user_id`, `document_id`, `filename`, `chunk_index`. HNSW cosine index + btree indexes on
  `user_id`/`document_id` (`metadataIndexes`).
- Because chunks are no longer a Prisma table, there is **no FK cascade** from `documents` to chunks:
  document deletion removes vectors explicitly (see below).

## Ingest pipeline (`ingestDocument`)

Triggered by `POST /api/documents` via `after()` (runs after the HTTP response; the client polls
`documents.status`). The pipeline persists its own state and never throws.

1. **Extract** (`extractor.ts`): PDF → Mistral OCR (`mistral-ocr-latest`, PDF sent as a base64 data
   URI, pages joined as markdown); on OCR failure/empty → `pdf-parse` fallback (flat text).
   `text/markdown/csv` → UTF-8. Sets `documents.extractor` to `mistral-ocr` or `local`.
2. **Chunk** (`chunking.ts`): `MDocument.fromMarkdown(md).chunk({ strategy: 'recursive',
language: Language.MARKDOWN, maxSize, overlap })`. `recursive` is used (not `markdown`+headers)
   because the latter **ignores `maxSize`**, which would produce unbounded chunks.
3. **Embed** (`ingest.ts`): a single `embedMany({ model, values, maxParallelCalls: 1, maxRetries: 5 })`.
   The SDK batches internally and backs off on 429s (no manual throttling).
4. **Upsert**: one `store.upsert({ ..., ids: `${documentId}:${i}`, deleteFilter: { document_id } })`.
   `deleteFilter` makes the replace **atomic** (old vectors deleted + new inserted in one transaction),
   so re-ingesting a document is idempotent with no empty window.

## Query pipeline (`/api/chat`)

1. **Rewrite** (`rewrite.ts`): `rewriteQuestion` folds a follow-up into a standalone question
   (`generateText`, temperature 0). Best-effort — falls back to the original question on error.
2. **Retrieve** (`retrieval.ts`): `embed` the query → `pgVector.query({ queryVector, topK: retrieveK,
minScore: minSimilarity, ef: efSearch, filter })`. The `filter` ALWAYS pins `user_id` and,
   when a conversation scope is set, `document_id: { $in: [...] }`.
3. **Rerank (optional)**: if `RAG_RERANK !== 'false'` and there are more than `finalK` hits, the top
   `rerankInputK` are reranked with an LLM scorer and truncated to `finalK`. **On failure (e.g. rate
   limit) it falls back to vector order.** See the cost note below.
4. **Generate** (`prompt.ts` + route): `buildChatPrompt` builds the system prompt (strict "answer only
   from context" + citation format `[Fonte: <filename>]`) with the retrieved context, then
   `streamText` streams the answer via `createTextStreamResponse({ stream: result.textStream })`.
   The assistant message is persisted in `streamText`'s `onEnd` callback; `result.consumeStream()`
   (no await) removes backpressure so generation runs to completion — and the answer is persisted —
   even if the client disconnects mid-stream. `textStream` (unlike `toTextStream`) propagates
   mid-stream errors to the client.

## Multi-tenancy & security

- **Every retrieval filters by `user_id`**, set server-side from the session — never from client input
  or model output. This is the tenant-isolation boundary; it must never be removed.
- Document deletion (`DELETE /api/documents/[id]`) removes vectors with
  `deleteVectors({ filter: { document_id, user_id } })` **before** deleting the Prisma row, so no
  orphan vectors remain retrievable.
- `store.ts` opens a **second `pg` pool** (separate from Prisma) against the pooled Neon endpoint
  (`DATABASE_URL`), `max: 5`. Keep the pool small to stay within Neon connection limits.

## Configuration (`RAG_CONFIG` in `config.ts`)

| Key                                         | Default                                        | Notes                                                           |
| ------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------- |
| `chatModel`                                 | `MISTRAL_CHAT_MODEL` or `mistral-small-latest` | chat + rewrite + reranker                                       |
| `embedModel` / `embedDim`                   | `mistral-embed` / `1024`                       | changing the model requires recreating the index + re-embedding |
| `ocrModel`                                  | `MISTRAL_OCR_MODEL` or `mistral-ocr-latest`    | PDF extraction                                                  |
| `chunkMaxSize` / `chunkOverlap`             | `1200` / `150`                                 | **characters** (recursive default length fn)                    |
| `indexName`                                 | `doc_chunks`                                   | Mastra vector index/table                                       |
| `hnswM` / `hnswEfConstruction` / `efSearch` | `16` / `64` / `100`                            | HNSW build + runtime recall                                     |
| `retrieveK` / `minSimilarity` / `finalK`    | `20` / `0.3` / `5`                             | candidates / cosine threshold / returned                        |
| `rerankEnabled` / `rerankInputK`            | `RAG_RERANK !== 'false'` / `10`                | see cost note                                                   |

Env vars: `MISTRAL_API_KEY` (required), `MISTRAL_CHAT_MODEL`, `MISTRAL_OCR_MODEL`, `RAG_RERANK`,
`DATABASE_URL`.

## Design decisions & trade-offs

- **No hybrid / full-text search.** Neither Mastra nor the LlamaIndex.TS Postgres store offers native
  hybrid (vector + FTS) retrieval or RRF fusion; the previous custom SQL branch was dropped. This is a
  **recall regression on exact matches** (codes, acronyms, proper nouns). Reranking mitigates precision,
  not lexical recall. Re-add a custom FTS+RRF layer over `doc_chunks` if exact-match recall matters.
- **Reranking cost.** `MastraAgentRelevanceScorer` issues **one LLM call per candidate, in parallel**.
  On the Mistral free tier this is slow/rate-limited, hence `rerankInputK` is capped and failures fall
  back to vector order. Disable with `RAG_RERANK=false`, or switch to a dedicated reranker
  (Cohere/ZeroEntropy = a single call) if latency matters.
- **No Mastra Agent + `createVectorQueryTool` for chat.** The frontend reads sources from the
  `X-RAG-Sources` response header (URI-encoded JSON — header values must stay latin-1, filenames may
  not be), which must be written before the stream body; agentic (tool-driven)
  retrieval happens _during_ streaming, so sources couldn't go in a header. Deterministic retrieval also
  **guarantees grounding** (the model can't skip retrieval). Direct `pgVector.query` is a documented
  Mastra pattern. Revisit if the app needs multi-hop retrieval or moves to in-band source streaming.
- **No Mastra Workflows for ingest / no Mastra Memory for chat.** The ingest is a linear 3-step pipeline
  already tracked by `documents.status`; a Workflow would add a storage backend + runtime for marginal
  benefit (its one real win — resume-from-step to avoid re-OCR — isn't worth it yet). Conversations/
  messages are relational app data tied to Better Auth (FK cascade, `sources`, scope); Mastra Memory
  targets agent semantic-recall/working-memory features this app does not use, and would lose relational
  integrity. Keep them on Prisma.

## Operational notes

- The Mastra `doc_chunks` table + HNSW index are created **at runtime** by `ensureIndex()` (idempotent
  `PgVector.createIndex`), not by a Prisma migration. `documents/conversations/messages` remain
  Prisma-managed.
- The `20260708120000_migrate_chunks_to_mastra` migration **drops the legacy `document_chunks` table**.
  Original uploaded files are not persisted, so chunk vectors cannot be regenerated from files. To
  preserve existing data, run `pnpm rag:reingest` (re-embeds `document_chunks.content` into the Mastra
  store) **before** applying that migration; otherwise existing documents must be re-uploaded.
