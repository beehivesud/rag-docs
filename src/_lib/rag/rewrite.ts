import 'server-only'
import { generateText } from 'ai'
import { logger } from '@/_lib/logger'
import { getLanguageModel, RAG_CONFIG } from './models'
import type { HistoryMessage } from './chat'

const REWRITE_SYSTEM_PROMPT = `Riscrivi l'ultima domanda dell'utente come domanda autonoma e autosufficiente, risolvendo pronomi e riferimenti impliciti con l'aiuto della conversazione precedente.

Regole:
- Mantieni la lingua originale della domanda.
- Non rispondere alla domanda: restituisci SOLO la domanda riscritta, senza premesse né virgolette.
- Se la domanda è già autonoma, restituiscila invariata.
- Conserva termini tecnici, sigle e nomi propri così come sono.`

// Bastano gli ultimi turni per risolvere i riferimenti; ogni messaggio viene
// troncato perché le risposte dell'assistente possono essere lunghe.
const MAX_REWRITE_TURNS = 6
const MAX_TURN_CHARS = 500

/**
 * Condensa una domanda di follow-up in una domanda autonoma prima del
 * retrieval: "e nel secondo caso?" produce un embedding inutile, la versione
 * riscritta no. Best-effort: con storico vuoto o in caso di errore restituisce
 * la domanda originale — il retrieval non si blocca mai per la riscrittura.
 */
export async function condenseQuestion(
  question: string,
  history: HistoryMessage[],
): Promise<string> {
  if (history.length === 0) return question

  try {
    const transcript = history
      .slice(-MAX_REWRITE_TURNS)
      .map(
        (m) =>
          `${m.role === 'user' ? 'Utente' : 'Assistente'}: ${m.content.slice(0, MAX_TURN_CHARS)}`,
      )
      .join('\n')

    const { text } = await generateText({
      model: getLanguageModel(),
      temperature: RAG_CONFIG.rewriteTemperature,
      system: REWRITE_SYSTEM_PROMPT,
      prompt: `Conversazione:\n${transcript}\n\nUltima domanda: ${question}`,
    })

    const rewritten = text.trim()
    if (rewritten.length === 0) return question

    logger.info('[rag:rewrite]', {
      original: question.slice(0, 80),
      rewritten: rewritten.slice(0, 80),
    })
    return rewritten
  } catch (error) {
    logger.error('[rag:rewrite] fallita, uso la domanda originale', {
      error: error instanceof Error ? error.message : String(error),
    })
    return question
  }
}
