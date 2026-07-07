export interface Source {
  id: string
  documentId: string
  filename: string
  /** Cosine similarity; null se il chunk è stato recuperato solo via full-text. */
  similarity: number | null
}

export interface ChatMessage {
  id?: string
  role: 'user' | 'assistant'
  content: string
  sources?: Source[]
}

export interface ConversationListItem {
  id: string
  title: string | null
  created_at: string
  updated_at: string
  _count: { messages: number }
}

export interface ConversationDetail {
  id: string
  title: string | null
  created_at: string
  updated_at: string
  messages: Array<{
    id: string
    role: 'user' | 'assistant'
    content: string
    sources: Source[] | null
    created_at: string
  }>
  /** Documenti a cui è ristretta la conversazione (vuoto = tutti). */
  scopedDocumentIds: string[]
}
