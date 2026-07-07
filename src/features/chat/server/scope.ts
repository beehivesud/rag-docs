import 'server-only'
import { prisma } from '@/_lib/utils/db'

/** Id dei documenti a cui è ristretta una conversazione (vuoto = tutti i doc). */
export async function getConversationScope(conversationId: string): Promise<string[]> {
  const rows = await prisma.conversation_documents.findMany({
    where: { conversation_id: conversationId },
    select: { document_id: true },
  })
  return rows.map((r) => r.document_id)
}

/**
 * Imposta lo scope di una conversazione ai soli documenti indicati, sostituendo
 * quello precedente. Filtra gli id ai documenti realmente posseduti dall'utente
 * (non ci si fida del client). Lista vuota = nessuno scope = ricerca su tutti i
 * documenti dell'utente. Ritorna gli id effettivamente applicati.
 */
export async function setConversationScope(
  conversationId: string,
  userId: string,
  documentIds: string[],
): Promise<string[]> {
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
            data: validIds.map((document_id) => ({ conversation_id: conversationId, document_id })),
            skipDuplicates: true,
          }),
        ]
      : []),
  ])

  return validIds
}
