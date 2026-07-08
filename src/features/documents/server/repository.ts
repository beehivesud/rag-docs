import 'server-only'
import { prisma } from '@/_lib/utils/db'
import type { Prisma } from '@/generated/prisma/client'

// Campi esposti al client (mai user_id o altri campi interni).
const documentSelect = {
  id: true,
  filename: true,
  mime_type: true,
  status: true,
  error: true,
  chunk_count: true,
  extractor: true,
  created_at: true,
} satisfies Prisma.documentsSelect

export type DocumentSummary = Prisma.documentsGetPayload<{ select: typeof documentSelect }>

/** Accesso dati (Prisma) per i documenti. I chunk vivono nel vector store (non qui). */
export const documentsRepository = {
  async findManyByUser(userId: string): Promise<DocumentSummary[]> {
    return prisma.documents.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      select: documentSelect,
    })
  },

  async create(input: {
    userId: string
    filename: string
    mimeType: string
  }): Promise<DocumentSummary> {
    return prisma.documents.create({
      data: {
        user_id: input.userId,
        filename: input.filename,
        mime_type: input.mimeType,
        status: 'pending',
      },
      select: documentSelect,
    })
  },

  /** Cancella filtrando per user_id: nega implicitamente i documenti altrui. */
  async deleteByIdAndUser(id: string, userId: string): Promise<number> {
    const { count } = await prisma.documents.deleteMany({
      where: { id, user_id: userId },
    })
    return count
  },
}
