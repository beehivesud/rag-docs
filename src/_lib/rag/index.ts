// Barrel del modulo RAG: unico punto d'ingresso pubblico. I consumatori
// (route API, feature) importano da '@/_lib/rag' senza conoscere i singoli file.
// Il flusso end-to-end è: extractDocument → chunkMarkdown → ingestDocument
// (indicizzazione nel vector store Mastra) e rewriteQuestion → retrieveChunks →
// buildChatPrompt → streamText (query).
export { RAG_CONFIG } from './config'
export { getLanguageModel, getEmbeddingModel } from './models'
export { getVectorStore, ensureIndex } from './store'
export { extractDocument } from './extractor'
export type { ExtractResult } from './extractor'
export { chunkMarkdown } from './chunking'
export { ingestDocument } from './ingest'
export type { IngestInput } from './ingest'
export { retrieveChunks } from './retrieval'
export type { RetrievedChunk } from './retrieval'
export { rewriteQuestion } from './rewrite'
export { buildChatPrompt } from './prompt'
export type { HistoryMessage, ChatPrompt } from './prompt'
