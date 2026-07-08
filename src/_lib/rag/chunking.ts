import { MDocument, Language } from '@mastra/rag'
import { RAG_CONFIG } from './config'

/**
 * Divide il markdown in chunk con la strategia `recursive` di Mastra applicata al
 * markdown: taglia prima sui separatori più grossi (heading, paragrafi, righe) e
 * scende di livello solo quando un blocco supera `maxSize`, così i chunk restano
 * semanticamente coerenti E limitati in lunghezza (l'embedding non riceve mai un
 * blocco fuori scala). Gli heading restano inline nel testo, quindi il contesto
 * di sezione è preservato senza logica custom.
 *
 * NB: si è scelto `recursive` e non `markdown`+headers perché quest'ultima ignora
 * `maxSize` (vedi reference @mastra/rag): una sezione lunga diventerebbe un chunk
 * fuori scala.
 */
export async function chunkMarkdown(markdown: string): Promise<string[]> {
  const chunks = await MDocument.fromMarkdown(markdown).chunk({
    strategy: 'recursive',
    language: Language.MARKDOWN,
    maxSize: RAG_CONFIG.chunkMaxSize,
    overlap: RAG_CONFIG.chunkOverlap,
  })

  return (
    chunks
      .map((chunk) => chunk.text.trim())
      // Scarta chunk vuoti/di soli spazi: non porterebbero segnale all'embedding.
      .filter((text) => text.length > 0)
  )
}
