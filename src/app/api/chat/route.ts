import { z } from 'zod'
import { createTextStreamResponse, streamText } from 'ai'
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

    const result = streamText({
      model: getLanguageModel(),
      temperature: RAG_CONFIG.chatTemperature,
      system,
      messages,
      // onEnd scatta a generazione completata (grazie a consumeStream anche se il
      // client si è disconnesso): è il punto di persistenza della risposta.
      onEnd: async ({ text }) => {
        try {
          await chatService.finalizeChat({ conversationId, content: text, sources })
          logger.info('[rag:chat] done', {
            conversationId,
            answerChars: text.length,
            sources: sources.length,
            totalMs: Date.now() - t0,
          })
        } catch (err) {
          // Il client ha già ricevuto il testo: l'errore di persistenza non deve
          // abbattere lo stream, ma va tracciato.
          logger.error('[rag:chat] persistenza risposta fallita', {
            conversationId,
            error: err instanceof Error ? err.message : String(err),
          })
        }
      },
      onError: ({ error }) => {
        logger.error('Errore durante lo streaming della chat', {
          conversationId,
          error: error instanceof Error ? error.message : String(error),
        })
      },
    })

    // Consumo server-side senza backpressure: la generazione corre fino in fondo
    // e onEnd persiste la risposta anche se il client chiude tab/connessione a
    // metà stream (altrimenti lo stream verrebbe abortito e la risposta persa).
    result.consumeStream()

    // textStream propaga gli errori mid-stream al client (il body va in errore),
    // a differenza di toTextStream che li ignorerebbe silenziosamente.
    return createTextStreamResponse({
      headers: {
        'Cache-Control': 'no-store',
        'X-Conversation-Id': conversationId,
        // encodeURIComponent: i filename nelle sources possono contenere caratteri
        // fuori dal latin-1, vietati nei valori degli header HTTP.
        'X-RAG-Sources': encodeURIComponent(JSON.stringify(sources)),
      },
      stream: result.textStream,
    })
  } catch (error) {
    return handleApiError(error, 'POST /api/chat')
  }
}
