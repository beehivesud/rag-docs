import 'server-only'
import type { ModelMessage } from 'ai'
import { logger } from '@/_lib/logger'
import { NotFoundError } from '@beehivesud/beehive-utils/server'
import {
  buildChatPrompt,
  condenseQuestion,
  retrieveChunks,
  RAG_CONFIG,
  type HistoryMessage,
} from '@/_lib/rag'
import { chatRepository } from './repository'
import type { Source } from '../interfaces/chat'

// Ultimi N messaggi passati al modello come contesto conversazionale.
const HISTORY_LIMIT = 10

interface PrepareChatInput {
  userId: string
  message: string
  conversationId?: string
  // Presente (anche vuoto) = imposta/sostituisce lo scope; assente = invariato.
  documentIds?: string[]
}

export interface PreparedChat {
  conversationId: string
  system: string
  messages: ModelMessage[]
  sources: Source[]
}

/**
 * Orchestrazione della chat RAG (senza HTTP/streaming, che restano nel route
 * handler): risolve/crea la conversazione, salva il messaggio utente, riscrive
 * il follow-up, risolve lo scope, recupera i chunk e costruisce il prompt.
 */
export const chatService = {
  async prepareChat({
    userId,
    message,
    conversationId,
    documentIds,
  }: PrepareChatInput): Promise<PreparedChat> {
    logger.info('[rag:chat] received', {
      userId,
      conversationId: conversationId ?? '(new)',
      query: message.slice(0, 80),
    })

    let convId = conversationId
    let history: HistoryMessage[] = []

    if (convId) {
      const conv = await chatRepository.findOwnedConversation(convId, userId)
      if (!conv) throw new NotFoundError('Conversazione non trovata')
      history = await chatRepository.loadRecentHistory(convId, HISTORY_LIMIT)
    } else {
      convId = await chatRepository.createConversation(userId, message.slice(0, 60))
    }

    // Salva subito il messaggio utente.
    await chatRepository.saveUserMessage(convId, message)

    // I follow-up ("e nel secondo caso?") producono query di ricerca inutili: se
    // c'è storico la domanda viene prima riscritta in forma autonoma. Al modello
    // di chat arriva comunque la domanda originale (ha lo storico).
    const searchQuery = await condenseQuestion(message, history)

    // Scope della conversazione: documentIds presente lo (ri)imposta, altrimenti
    // si usa quello salvato. Vuoto = ricerca su tutti i documenti dell'utente.
    const scopedIds =
      documentIds !== undefined
        ? await chatRepository.setScope(convId, userId, documentIds)
        : await chatRepository.getScope(convId)

    const chunks = await retrieveChunks(
      userId,
      searchQuery,
      scopedIds.length > 0 ? scopedIds : undefined,
    )
    const { system, messages } = buildChatPrompt(message, chunks, history)

    const sources: Source[] = chunks.map((c) => ({
      id: c.id,
      documentId: c.document_id,
      filename: c.filename,
      similarity: c.similarity === null ? null : Number(c.similarity.toFixed(4)),
    }))

    logger.info('[rag:chat] generating', {
      conversationId: convId,
      model: RAG_CONFIG.chatModel,
      contextChunks: chunks.length,
      historyMessages: history.length,
      scopedDocuments: scopedIds.length,
    })

    return { conversationId: convId, system, messages, sources }
  },

  /** Persiste la risposta dell'assistente e aggiorna il timestamp conversazione. */
  async finalizeChat(input: {
    conversationId: string
    content: string
    sources: Source[]
  }): Promise<void> {
    await chatRepository.saveAssistantMessage(input.conversationId, input.content, input.sources)
    await chatRepository.touchConversation(input.conversationId)
  },
}
