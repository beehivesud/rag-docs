import { createMistral } from '@ai-sdk/mistral'
import { MastraAgentRelevanceScorer } from '@mastra/rag'
import type { MastraLanguageModel } from '@mastra/core/agent'
import type { EmbeddingModel, LanguageModel } from 'ai'

/**
 * Configurazione centrale del RAG. I valori sono sovrascrivibili via env così
 * cambiare modello LLM è una modifica di configurazione, non di codice.
 * NB: la dimensione dell'embedding (1024) è cablata nell'indice pgvector gestito
 * da Mastra (vector(1024)). Cambiare modello di embeddings richiede di ricreare
 * l'indice con la nuova dimensione e un re-embedding dell'intero corpus.
 */
export const RAG_CONFIG = {
  chatModel: process.env.MISTRAL_CHAT_MODEL ?? 'mistral-small-latest',
  embedModel: 'mistral-embed',
  ocrModel: process.env.MISTRAL_OCR_MODEL ?? 'mistral-ocr-latest',
  embedDim: 1024,

  // ── Chunking ──────────────────────────────────────────────────────────────
  // Strategia `recursive` di Mastra con language 'markdown': taglia sui separatori
  // markdown ma garantisce il cap di lunghezza (a differenza di 'markdown'+headers,
  // che ignora maxSize). La misura è in CARATTERI (lengthFunction di default).
  chunkMaxSize: 1200, // caratteri: dimensione massima di un chunk
  chunkOverlap: 150, // caratteri condivisi tra chunk contigui: cuce i concetti a cavallo
  embedBatchSize: 64, // testi per chiamata all'API di embedding

  // ── Vector store (indice pgvector gestito da Mastra) ──────────────────────
  indexName: 'doc_chunks', // nome logico dell'indice/tabella Mastra
  hnswM: 16, // grado del grafo HNSW (build)
  hnswEfConstruction: 64, // ampiezza candidati in build (qualità/velocità)
  efSearch: 100, // ef_search a runtime: alza la recall dell'indice HNSW

  // ── Retrieval ─────────────────────────────────────────────────────────────
  retrieveK: 20, // candidati recuperati dal ramo vettoriale
  minSimilarity: 0.3, // soglia cosine (minScore): sotto questa un candidato viene scartato
  finalK: 5, // chunk restituiti al chiamante

  // ── Reranking (opzionale) ──────────────────────────────────────────────────
  // Riordina i candidati con un LLM-scorer che riusa il modello Mistral (nessun
  // vendor nuovo): più precisione, MA una chiamata LLM PER candidato (in parallelo)
  // → su free tier è lento/rate-limited. Fallback all'ordine vettoriale se fallisce.
  // Disabilitabile con RAG_RERANK=false.
  rerankEnabled: process.env.RAG_RERANK !== 'false',
  rerankInputK: 10, // quanti dei top candidati passare al reranker (limita le chiamate LLM)

  // ── Generazione ───────────────────────────────────────────────────────────
  chatTemperature: 0.2, // bassa: risposte ancorate al contesto, non creative
  rewriteTemperature: 0, // riscrittura query: fedele, deterministica
} as const

function requireApiKey(): string {
  const apiKey = process.env.MISTRAL_API_KEY
  if (!apiKey) {
    throw new Error(
      'MISTRAL_API_KEY non configurata. Aggiungila in .env.local (vedi .env.example).',
    )
  }
  return apiKey
}

// Provider Mistral (Vercel AI SDK) istanziato in modo lazy e riusato per l'intero
// processo (singleton): la API key viene convalidata una sola volta. `??=` assegna
// solo alla prima invocazione.
let provider: ReturnType<typeof createMistral> | undefined
function getProvider(): ReturnType<typeof createMistral> {
  provider ??= createMistral({ apiKey: requireApiKey() })
  return provider
}

// Un solo modello di linguaggio: in AI SDK temperatura e streaming sono parametri
// per-chiamata (streamText/generateText), non del modello. Chat e riscrittura
// condividono quindi lo stesso modello e differiscono solo nei parametri di call.
export function getLanguageModel(): LanguageModel {
  return getProvider().languageModel(RAG_CONFIG.chatModel)
}

export function getEmbeddingModel(): EmbeddingModel {
  return getProvider().embedding(RAG_CONFIG.embedModel)
}

// Reranker relevance-scorer basato su LLM (Mastra): riusa il modello Mistral di
// chat per assegnare a ogni candidato un punteggio di rilevanza semantica.
let rerankScorer: MastraAgentRelevanceScorer | undefined
export function getRerankScorer(): MastraAgentRelevanceScorer {
  // Il modello AI SDK è runtime-compatibile con l'Agent interno dello scorer
  // (che accetta LanguageModelV4); il tipo MastraLanguageModel ridefinisce però
  // doGenerate/doStream (quirk di tipizzazione di Mastra) → cast necessario.
  const model = getProvider().languageModel(RAG_CONFIG.chatModel) as unknown as MastraLanguageModel
  rerankScorer ??= new MastraAgentRelevanceScorer('rag-reranker', model)
  return rerankScorer
}
