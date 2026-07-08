import { createMistral } from '@ai-sdk/mistral'
import { MastraAgentRelevanceScorer } from '@mastra/rag'
import type { MastraLanguageModel } from '@mastra/core/agent'
import type { EmbeddingModel, LanguageModel } from 'ai'
import { RAG_CONFIG } from './config'

/**
 * Factory dei modelli AI (provider Mistral via Vercel AI SDK). I nomi dei
 * modelli e i parametri vengono da RAG_CONFIG (./config.ts).
 */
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
