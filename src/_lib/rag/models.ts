import { ChatMistralAI, MistralAIEmbeddings } from '@langchain/mistralai'

/**
 * Configurazione centrale del RAG. I valori sono sovrascrivibili via env così
 * cambiare modello LLM è una modifica di configurazione, non di codice.
 * NB: la dimensione dell'embedding (1024) è cablata nello schema Prisma
 * (vector(1024)). Cambiare modello di embeddings richiede una nuova migration e
 * un re-embedding dell'intero corpus.
 */
export const RAG_CONFIG = {
  chatModel: process.env.MISTRAL_CHAT_MODEL ?? 'mistral-small-latest',
  embedModel: 'mistral-embed',
  embedDim: 1024,
  chunkSize: 1000, // caratteri: abbastanza contesto per chunk autosufficienti
  chunkOverlap: 120, // ~12%: cuce i concetti a cavallo di due chunk senza gonfiare l'indice
  embedBatchSize: 64,

  // ── Retrieval ─────────────────────────────────────────────────────────────
  retrieveK: 20, // candidati per ciascun ramo della hybrid search (vettoriale e full-text)
  hnswEfSearch: 100, // ef_search runtime: alza la recall dell'indice HNSW (trade-off latenza)
  minSimilarity: 0.3, // soglia cosine: sotto questa un candidato vettoriale viene scartato
  rrfK: 60, // costante RRF (valore standard in letteratura): smorza il peso dei primi rank
  finalK: 5, // chunk restituiti al chiamante dopo la fusione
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

// Client istanziati in modo lazy e riusati per l'intero processo (singleton):
// il costruttore convalida la API key una sola volta e si evita di ricreare il
// client a ogni richiesta. `??=` assegna solo alla prima invocazione.
let chatModel: ChatMistralAI | undefined
export function getChatModel(): ChatMistralAI {
  chatModel ??= new ChatMistralAI({
    apiKey: requireApiKey(),
    model: RAG_CONFIG.chatModel,
    temperature: 0.2, // bassa: risposte deterministiche e ancorate al contesto, non creative
    streaming: true, // la route /api/chat consuma la risposta token-per-token
    maxRetries: 3,
  })
  return chatModel
}

// Modello per la riscrittura della query (condensazione dei follow-up in
// domande autonome prima del retrieval): stesso modello della chat ma
// non-streaming e a temperatura 0 — serve una riscrittura fedele, non creativa.
let rewriteModel: ChatMistralAI | undefined
export function getRewriteModel(): ChatMistralAI {
  rewriteModel ??= new ChatMistralAI({
    apiKey: requireApiKey(),
    model: RAG_CONFIG.chatModel,
    temperature: 0,
    maxRetries: 2,
  })
  return rewriteModel
}

let embeddings: MistralAIEmbeddings | undefined
export function getEmbeddings(): MistralAIEmbeddings {
  embeddings ??= new MistralAIEmbeddings({
    apiKey: requireApiKey(),
    model: RAG_CONFIG.embedModel,
    // Free tier: maxRetries alto per assorbire i 429 (rate limit ~1 req/s).
    maxRetries: 5,
  })
  return embeddings
}
