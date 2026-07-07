import type { DocumentItem } from '../interfaces/document'

export type { DocumentItem }

async function parseError(response: Response, fallback: string): Promise<never> {
  const body = await response.json().catch(() => ({}))
  throw new Error(body?.error?.message || fallback)
}

export const documentsApi = {
  async list(): Promise<DocumentItem[]> {
    const response = await fetch('/api/documents')
    if (!response.ok) await parseError(response, 'Errore nel caricamento dei documenti')
    const result = await response.json()
    return result.data
  },

  async upload(file: File): Promise<DocumentItem> {
    const formData = new FormData()
    formData.append('file', file)

    const response = await fetch('/api/documents', { method: 'POST', body: formData })
    if (!response.ok) await parseError(response, 'Errore durante il caricamento')
    const result = await response.json()
    return result.data
  },

  async remove(id: string): Promise<void> {
    const response = await fetch(`/api/documents/${id}`, { method: 'DELETE' })
    if (!response.ok) await parseError(response, "Errore durante l'eliminazione")
  },
}
