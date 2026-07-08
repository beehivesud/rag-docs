import 'server-only'
import { prisma } from '@/_lib/utils/db'
import type { Prisma } from '@/generated/prisma/client'
import type { HistoryMessage } from '@/_lib/rag'
import type { Source } from '../interfaces/chat'

/**
 * Accesso dati (Prisma) per la chat: conversazioni, messaggi e scope della
 * conversazione. Nessuna logica di orchestrazione — quella sta nel service.
 */
export const chatRepository = {
  /** Conversazione dell'utente (null se inesistente o non di proprietà). */
  async findOwnedConversation(id: string, userId: string): Promise<{ id: string } | null> {
    return prisma.conversations.findFirst({
      where: { id, user_id: userId },
      select: { id: true },
    })
  },

  /** Ultimi `limit` messaggi in ordine cronologico, mappati per il modello. */
  async loadRecentHistory(conversationId: string, limit: number): Promise<HistoryMessage[]> {
    const rows = await prisma.messages.findMany({
      where: { conversation_id: conversationId },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: { role: true, content: true },
    })
    return rows.reverse().map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
  },

  async createConversation(userId: string, title: string): Promise<string> {
    const conv = await prisma.conversations.create({
      data: { user_id: userId, title },
      select: { id: true },
    })
    return conv.id
  },

  async saveUserMessage(conversationId: string, content: string): Promise<void> {
    await prisma.messages.create({
      data: { conversation_id: conversationId, role: 'user', content },
    })
  },

  async saveAssistantMessage(
    conversationId: string,
    content: string,
    sources: Source[],
  ): Promise<void> {
    await prisma.messages.create({
      // `Source[]` (interface, senza index signature) non combacia col tipo JSON
      // di Prisma pur essendo JSON-serializzabile: cast standard verso InputJsonValue.
      data: {
        conversation_id: conversationId,
        role: 'assistant',
        content,
        sources: sources as unknown as Prisma.InputJsonValue,
      },
    })
  },

  async touchConversation(conversationId: string): Promise<void> {
    await prisma.conversations.update({
      where: { id: conversationId },
      data: { updated_at: new Date() },
    })
  },

  /** Id dei documenti a cui è ristretta una conversazione (vuoto = tutti). */
  async getScope(conversationId: string): Promise<string[]> {
    const rows = await prisma.conversation_documents.findMany({
      where: { conversation_id: conversationId },
      select: { document_id: true },
    })
    return rows.map((r) => r.document_id)
  },

  /**
   * Imposta lo scope ai soli documenti indicati, sostituendo il precedente.
   * Filtra gli id ai documenti realmente posseduti dall'utente (non ci si fida
   * del client). Lista vuota = nessuno scope. Ritorna gli id applicati.
   */
  async setScope(conversationId: string, userId: string, documentIds: string[]): Promise<string[]> {
    const validIds =
      documentIds.length === 0
        ? []
        : (
            await prisma.documents.findMany({
              where: { user_id: userId, id: { in: documentIds } },
              select: { id: true },
            })
          ).map((d) => d.id)

    await prisma.$transaction([
      prisma.conversation_documents.deleteMany({ where: { conversation_id: conversationId } }),
      ...(validIds.length > 0
        ? [
            prisma.conversation_documents.createMany({
              data: validIds.map((document_id) => ({
                conversation_id: conversationId,
                document_id,
              })),
              skipDuplicates: true,
            }),
          ]
        : []),
    ])

    return validIds
  },
}
