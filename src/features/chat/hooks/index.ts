'use client'

import { useCallback, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { chatApi } from '../client/api'
import type { ChatMessage } from '../interfaces/chat'

const CONVERSATIONS_KEY = ['conversations']

export function useConversations() {
  const { data, isLoading } = useQuery({
    queryKey: CONVERSATIONS_KEY,
    queryFn: chatApi.listConversations,
  })
  return { conversations: data ?? [], isLoading }
}

export function useDeleteConversation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => chatApi.deleteConversation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CONVERSATIONS_KEY })
      toast.success('Conversazione eliminata')
    },
    onError: (error: Error) => toast.error(error.message),
  })
}

/**
 * Stato locale di una sessione di chat: messaggi correnti, conversazione attiva,
 * invio con streaming token-by-token.
 */
export function useChat() {
  const qc = useQueryClient()
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  // Scope: documenti selezionati per la conversazione. Vuoto = tutti i documenti.
  const [scopedIds, setScopedIds] = useState<Set<string>>(new Set())

  const toggleScope = useCallback((id: string) => {
    setScopedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const newConversation = useCallback(() => {
    setConversationId(null)
    setMessages([])
    setScopedIds(new Set())
  }, [])

  const loadConversation = useCallback(async (id: string) => {
    try {
      const conv = await chatApi.getConversation(id)
      setConversationId(conv.id)
      setScopedIds(new Set(conv.scopedDocumentIds))
      setMessages(
        conv.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          sources: m.sources ?? undefined,
        })),
      )
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Errore nel caricamento')
    }
  }, [])

  const send = useCallback(
    async (text: string) => {
      const message = text.trim()
      if (!message || isStreaming) return

      setMessages((prev) => [
        ...prev,
        { role: 'user', content: message },
        { role: 'assistant', content: '' },
      ])
      setIsStreaming(true)

      try {
        const { conversationId: newId, sources } = await chatApi.streamChat({
          message,
          conversationId: conversationId ?? undefined,
          // Il client è autoritativo sullo scope: invia sempre la selezione
          // corrente (vuota = ricerca su tutti i documenti).
          documentIds: Array.from(scopedIds),
          onToken: (token) =>
            setMessages((prev) => {
              const copy = [...prev]
              const last = copy[copy.length - 1]
              copy[copy.length - 1] = { ...last, content: last.content + token }
              return copy
            }),
        })

        setConversationId(newId)
        setMessages((prev) => {
          const copy = [...prev]
          copy[copy.length - 1] = { ...copy[copy.length - 1], sources }
          return copy
        })
        qc.invalidateQueries({ queryKey: CONVERSATIONS_KEY })
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Errore durante la chat')
        // Rimuove la coppia utente/assistant non completata.
        setMessages((prev) => prev.slice(0, -2))
      } finally {
        setIsStreaming(false)
      }
    },
    [conversationId, isStreaming, qc, scopedIds],
  )

  return {
    conversationId,
    messages,
    isStreaming,
    scopedIds,
    toggleScope,
    send,
    newConversation,
    loadConversation,
  }
}
