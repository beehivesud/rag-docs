import { logger } from '@/_lib/logger'

export interface ExtractResult {
  /** Contenuto testuale del documento, in markdown quando possibile. */
  markdown: string
  /** Estrattore usato (persistito su documents.extractor). Solo "local". */
  extractor: 'local'
}

/**
 * Estrae il contenuto testuale di un documento come testo/markdown.
 *  - PDF con testo → pdf-parse
 *  - text/plain, text/markdown, text/csv → UTF-8
 *
 * NB: senza OCR i PDF scansionati (immagini) non producono testo — verranno
 * scartati a valle perché il chunking non trova contenuto.
 */
export async function extractDocument(buffer: Buffer, mimeType: string): Promise<ExtractResult> {
  logger.debug('[rag:extract] start', { mimeType })
  const markdown = await localExtract(buffer, mimeType)
  return { markdown, extractor: 'local' }
}

async function localExtract(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType === 'application/pdf') {
    // Import diretto del modulo interno per evitare il debug-path di pdf-parse
    // (index.js tenta di leggere un PDF di test quando eseguito senza parent).
    // È dinamico anche per non caricare la dipendenza quando il file non è un PDF.
    const mod = (await import('pdf-parse/lib/pdf-parse.js')) as unknown as {
      default: (data: Buffer) => Promise<{ text: string }>
    }
    // Normalizza l'export: a seconda dell'interop CJS/ESM la funzione può stare
    // su `default` oppure essere il modulo stesso.
    const pdfParse = mod.default ?? (mod as unknown as (data: Buffer) => Promise<{ text: string }>)
    const { text } = await pdfParse(buffer)
    return text
  }
  // Formati testuali (text/plain, text/markdown, text/csv, ...): il buffer è già
  // testo, basta decodificarlo come UTF-8.
  return buffer.toString('utf-8')
}
