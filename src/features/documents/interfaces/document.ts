export type DocumentStatus = 'pending' | 'processing' | 'ready' | 'failed'

export interface DocumentItem {
  id: string
  filename: string
  mime_type: string | null
  status: DocumentStatus
  error: string | null
  chunk_count: number
  extractor: string | null
  created_at: string
}
