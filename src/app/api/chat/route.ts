import { z } from 'zod'
import { streamText } from 'ai'
import { verifyAuthenticated } from '@/_lib/auth/auth-guards'
import { logger } from '@/_lib/logger'
import { getLanguageModel, RAG_CONFIG } from '@/_lib/rag'
import { chatService } from '@/features/chat/server/service'
import { handleApiError } from '@beehivesud/beehive-utils/server'

export const runtime = 'nodejs'
export const maxDuration = 60

const chatBodySchema = z.object({
  message: z.string().min(1, 'Il messaggio non può essere vuoto').max(8000),
  conversationId: z.uuid().optional(),
  // Scope opzionale: restringe il retrieval a questi documenti. Presente (anche
  // vuoto) = imposta/sostituisce lo scope della conversazione; assente = invariato.
  documentIds: z.array(z.uuid()).max(100).optional(),
})

export async function POST(request: Request) {
  try {
    const session = await verifyAuthenticated()
    const t0 = Date.now()
    const body = chatBodySchema.parse(await request.json())

    // Orchestrazione (retrieval, prompt, persistenza msg utente) nel service.
    const { conversationId, system, messages, sources } = await chatService.prepareChat({
      userId: session.user.id,
      ...body,
    })

    // HTTP/streaming restano qui: si consuma il textStream e, a fine stream, il
    // service persiste la risposta dell'assistente.
    const result = streamText({
      model: getLanguageModel(),
      temperature: RAG_CONFIG.chatTemperature,
      system,
      messages,
    })
    const encoder = new TextEncoder()

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let full = ''
        try {
          for await (const delta of result.textStream) {
            if (delta) {
              full += delta
              controller.enqueue(encoder.encode(delta))
            }
          }
          await chatService.finalizeChat({ conversationId, content: full, sources })
          logger.info('[rag:chat] done', {
            conversationId,
            answerChars: full.length,
            sources: sources.length,
            totalMs: Date.now() - t0,
          })
        } catch (err) {
          logger.error('Errore durante lo streaming della chat', {
            conversationId,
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
        'X-Conversation-Id': conversationId,
        'X-RAG-Sources': JSON.stringify(sources),
      },
    })
  } catch (error) {
    return handleApiError(error, 'POST /api/chat')
  }
}
