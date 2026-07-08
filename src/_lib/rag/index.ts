// Barrel del modulo RAG: unico punto d'ingresso pubblico. I consumatori
// (route API, feature) importano da '@/_lib/rag' senza conoscere i singoli file.
// Il flusso end-to-end è: extractDocument → chunkMarkdown → ingestDocument
// (indicizzazione nel vector store Mastra) e condenseQuestion → retrieveChunks →
// buildChatPrompt → streamText (query).
export { RAG_CONFIG, getLanguageModel, getEmbeddingModel } from './models'
export { getVectorStore, ensureIndex } from './store'
export { extractDocument } from './extractor'
export type { ExtractResult } from './extractor'
export { chunkMarkdown } from './chunking'
export { ingestDocument } from './ingest'
export type { IngestInput } from './ingest'
export { retrieveChunks } from './retrieval'
export type { RetrievedChunk } from './retrieval'
export { condenseQuestion } from './rewrite'
export { buildChatPrompt } from './chat'
export type { HistoryMessage, ChatPrompt } from './chat'
