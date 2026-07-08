import type { ConversationDetail, ConversationListItem, Source } from '../interfaces/chat'

export type { ConversationDetail, ConversationListItem, Source }

async function parseError(response: Response, fallback: string): Promise<never> {
  const body = await response.json().catch(() => ({}))
  throw new Error(body?.error?.message || fallback)
}

export interface StreamChatArgs {
  message: string
  conversationId?: string
  /** Scope della conversazione: restringe il retrieval a questi documenti. */
  documentIds?: string[]
  onToken: (token: string) => void
}

export interface StreamChatResult {
  conversationId: string
  sources: Source[]
}

export const chatApi = {
  async listConversations(): Promise<ConversationListItem[]> {
    const response = await fetch('/api/conversations')
    if (!response.ok) await parseError(response, 'Errore nel caricamento delle conversazioni')
    return (await response.json()).data
  },

  async getConversation(id: string): Promise<ConversationDetail> {
    const response = await fetch(`/api/conversations/${id}`)
    if (!response.ok) await parseError(response, 'Errore nel caricamento della conversazione')
    return (await response.json()).data
  },

  async deleteConversation(id: string): Promise<void> {
    const response = await fetch(`/api/conversations/${id}`, { method: 'DELETE' })
    if (!response.ok) await parseError(response, "Errore durante l'eliminazione")
  },

  /**
   * Invia un messaggio e consuma la risposta in streaming (text/plain).
   * conversationId e fonti arrivano negli header, disponibili prima del body.
   */
  async streamChat({
    message,
    conversationId,
    documentIds,
    onToken,
  }: StreamChatArgs): Promise<StreamChatResult> {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, conversationId, documentIds }),
    })

    if (!response.ok || !response.body) {
      await parseError(response, 'Errore durante la chat')
    }

    const convId = response.headers.get('X-Conversation-Id') ?? conversationId ?? ''
    // L'header è JSON URI-encoded (i valori degli header devono restare latin-1).
    const rawSources = response.headers.get('X-RAG-Sources')
    let sources: Source[] = []
    if (rawSources) {
      try {
        sources = JSON.parse(decodeURIComponent(rawSources))
      } catch {
        sources = []
      }
    }

    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      onToken(decoder.decode(value, { stream: true }))
    }

    return { conversationId: convId, sources }
  },
}
