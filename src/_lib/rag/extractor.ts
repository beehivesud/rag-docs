import { Mistral } from '@mistralai/mistralai'
import { logger } from '@/_lib/logger'
import { RAG_CONFIG } from './models'

export interface ExtractResult {
  /** Contenuto testuale del documento, in markdown quando possibile. */
  markdown: string
  /** Estrattore che ha prodotto il contenuto (persistito su documents.extractor). */
  extractor: 'local' | 'mistral-ocr'
}

// Client Mistral (SDK ufficiale) per l'OCR, istanziato in modo lazy e riusato.
let mistral: Mistral | undefined
function getMistralClient(): Mistral {
  if (!mistral) {
    const apiKey = process.env.MISTRAL_API_KEY
    if (!apiKey) {
      throw new Error('MISTRAL_API_KEY non configurata: OCR non disponibile.')
    }
    mistral = new Mistral({ apiKey })
  }
  return mistral
}

/**
 * Estrae il contenuto testuale di un documento come markdown.
 *  - PDF → Mistral Document/OCR (markdown strutturato, gestisce anche gli
 *    scansionati). Fallback a pdf-parse se l'OCR fallisce.
 *  - text/plain, text/markdown, text/csv → UTF-8 (nessuna struttura da estrarre).
 */
export async function extractDocument(buffer: Buffer, mimeType: string): Promise<ExtractResult> {
  logger.debug('[rag:extract] start', { mimeType })

  if (mimeType === 'application/pdf') {
    const tOcr = Date.now()
    try {
      const { markdown, pages } = await ocrExtract(buffer, mimeType)
      if (markdown.trim().length > 0) {
        logger.info('[rag:extract] OCR ok', {
          model: RAG_CONFIG.ocrModel,
          pages,
          chars: markdown.length,
          ms: Date.now() - tOcr,
        })
        return { markdown, extractor: 'mistral-ocr' }
      }
      logger.warn('[rag:extract] OCR ha prodotto testo vuoto, fallback a pdf-parse')
    } catch (error) {
      logger.warn('[rag:extract] OCR fallito, fallback a pdf-parse', {
        error: error instanceof Error ? error.message : String(error),
      })
    }
    const tFallback = Date.now()
    const markdown = await pdfParseExtract(buffer)
    logger.info('[rag:extract] pdf-parse ok (fallback)', {
      chars: markdown.length,
      ms: Date.now() - tFallback,
    })
    return { markdown, extractor: 'local' }
  }

  // Formati testuali: il buffer è già testo, basta decodificarlo come UTF-8.
  const markdown = buffer.toString('utf-8')
  logger.info('[rag:extract] testo UTF-8', { mimeType, chars: markdown.length })
  return { markdown, extractor: 'local' }
}

/**
 * OCR via Mistral: il PDF viene passato come data URI base64 (niente upload
 * separato). La risposta è una lista di pagine in markdown, concatenate in
 * ordine. Restituisce markdown con heading reali, così il chunking a heading
 * lavora anche sui PDF.
 */
async function ocrExtract(
  buffer: Buffer,
  mimeType: string,
): Promise<{ markdown: string; pages: number }> {
  const dataUri = `data:${mimeType};base64,${buffer.toString('base64')}`
  const response = await getMistralClient().ocr.process({
    model: RAG_CONFIG.ocrModel,
    document: { type: 'document_url', documentUrl: dataUri },
  })
  const markdown = response.pages
    .map((page) => page.markdown)
    .join('\n\n')
    .trim()
  return { markdown, pages: response.pages.length }
}

/**
 * Fallback: estrazione locale del testo dal PDF con pdf-parse. Produce testo
 * piatto (nessuna struttura markdown). Import diretto del modulo interno per
 * evitare il debug-path di pdf-parse (index.js tenta di leggere un PDF di test
 * quando eseguito senza parent); dinamico per non caricarlo quando non serve.
 */
async function pdfParseExtract(buffer: Buffer): Promise<string> {
  const mod = (await import('pdf-parse/lib/pdf-parse.js')) as unknown as {
    default: (data: Buffer) => Promise<{ text: string }>
  }
  const pdfParse = mod.default ?? (mod as unknown as (data: Buffer) => Promise<{ text: string }>)
  const { text } = await pdfParse(buffer)
  return text
}
