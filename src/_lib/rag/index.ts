// Barrel del modulo RAG: unico punto d'ingresso pubblico. I consumatori
// (route API, feature) importano da '@/_lib/rag' senza conoscere i singoli file.
// Il flusso end-to-end è: extractDocument → chunkMarkdown → ingestDocument
// (indicizzazione) e condenseQuestion → retrieveChunks → buildChatMessages →
// getChatModel (query).
export { RAG_CONFIG, getChatModel, getEmbeddings } from './models'
export { extractDocument } from './extractor'
export type { ExtractResult } from './extractor'
export { chunkMarkdown } from './chunking'
export { ingestDocument } from './ingest'
export type { IngestInput } from './ingest'
export { retrieveChunks } from './retrieval'
export { condenseQuestion } from './rewrite'
export type { RetrievedChunk } from './retrieval'
export { buildChatMessages } from './chat'
export type { HistoryMessage } from './chat'
