import { z } from 'zod'
import { verifyAuthenticated } from '@/_lib/auth/auth-guards'
import { logger } from '@/_lib/logger'
import { prisma } from '@/_lib/utils/db'
import {
  buildChatMessages,
  condenseQuestion,
  getChatModel,
  retrieveChunks,
  type HistoryMessage,
} from '@/_lib/rag'
import { getConversationScope, setConversationScope } from '@/features/chat/server/scope'
import { errorResponse, handleApiError, HTTP_STATUS } from '@beehivesud/beehive-utils/server'

export const runtime = 'nodejs'
export const maxDuration = 60

const chatBodySchema = z.object({
  message: z.string().min(1, 'Il messaggio non può essere vuoto').max(8000),
  conversationId: z.uuid().optional(),
  // Scope opzionale: restringe il retrieval a questi documenti. Presente (anche
  // vuoto) = imposta/sostituisce lo scope della conversazione; assente = invariato.
  documentIds: z.array(z.uuid()).max(100).optional(),
})

const HISTORY_LIMIT = 10 // ultimi N messaggi passati al modello come contesto conversazionale

export async function POST(request: Request) {
  try {
    const session = await verifyAuthenticated()
    const userId = session.user.id

    const t0 = Date.now()
    const { message, conversationId, documentIds } = chatBodySchema.parse(await request.json())
    logger.info('[rag:chat] received', {
      userId,
      conversationId: conversationId ?? '(new)',
      query: message.slice(0, 80),
    })

    // Risolvi/crea la conversazione, verificando sempre la proprietà.
    let convId = conversationId
    let history: HistoryMessage[] = []

    if (convId) {
      const conv = await prisma.conversations.findFirst({
        where: { id: convId, user_id: userId },
        select: { id: true },
      })
      if (!conv) {
        return errorResponse('Conversazione non trovata', HTTP_STATUS.NOT_FOUND)
      }
      const prev = await prisma.messages.findMany({
        where: { conversation_id: convId },
        orderBy: { created_at: 'desc' },
        take: HISTORY_LIMIT,
        select: { role: true, content: true },
      })
      history = prev
        .reverse()
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
    } else {
      const conv = await prisma.conversations.create({
        data: {
          user_id: userId,
          title: message.slice(0, 60),
        },
        select: { id: true },
      })
      convId = conv.id
    }

    // Salva subito il messaggio utente.
    await prisma.messages.create({
      data: { conversation_id: convId, role: 'user', content: message },
    })

    // I follow-up ("e nel secondo caso?") producono query di ricerca inutili:
    // se c'è storico, la domanda viene prima riscritta in forma autonoma.
    // Al modello di chat arriva comunque la domanda originale (ha lo storico).
    const searchQuery = await condenseQuestion(message, history)

    // Scope della conversazione: se il client invia documentIds lo (ri)imposta,
    // altrimenti si usa quello già salvato. Vuoto = ricerca su tutti i documenti.
    const scopedIds =
      documentIds !== undefined
        ? await setConversationScope(convId, userId, documentIds)
        : await getConversationScope(convId)

    // Retrieval filtrato per utente (+ scope opzionale della conversazione).
    // retrieveChunks emette il proprio log "[rag:retrieve]".
    const chunks = await retrieveChunks(
      userId,
      searchQuery,
      scopedIds.length > 0 ? scopedIds : undefined,
    )
    const messages = buildChatMessages(message, chunks, history)
    logger.info('[rag:chat] generating', {
      conversationId: convId,
      model: process.env.MISTRAL_CHAT_MODEL ?? 'mistral-small-latest',
      contextChunks: chunks.length,
      historyMessages: history.length,
      scopedDocuments: scopedIds.length,
    })

    const sources = chunks.map((c) => ({
      id: c.id,
      documentId: c.document_id,
      filename: c.filename,
      // null quando il chunk arriva solo dal ramo full-text della hybrid search
      similarity: c.similarity === null ? null : Number(c.similarity.toFixed(4)),
    }))

    // Stream della risposta; a fine stream persiste il messaggio assistant.
    const llmStream = await getChatModel().stream(messages)
    const encoder = new TextEncoder()
    const finalConvId = convId

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let full = ''
        try {
          for await (const chunk of llmStream) {
            const text =
              typeof chunk.content === 'string'
                ? chunk.content
                : chunk.content.map((p) => ('text' in p ? p.text : '')).join('')
            if (text) {
              full += text
              controller.enqueue(encoder.encode(text))
            }
          }
          await prisma.messages.create({
            data: {
              conversation_id: finalConvId,
              role: 'assistant',
              content: full,
              sources,
            },
          })
          await prisma.conversations.update({
            where: { id: finalConvId },
            data: { updated_at: new Date() },
          })
          logger.info('[rag:chat] done', {
            conversationId: finalConvId,
            answerChars: full.length,
            sources: sources.length,
            totalMs: Date.now() - t0,
          })
        } catch (err) {
          logger.error('Errore durante lo streaming della chat', {
            conversationId: finalConvId,
            error: err instanceof Error ? err.message : String(err),
          })
          controller.error(err)
          return
        }
        controller.close()
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Conversation-Id': finalConvId,
        'X-RAG-Sources': JSON.stringify(sources),
      },
    })
  } catch (error) {
    return handleApiError(error, 'POST /api/chat')
  }
}
