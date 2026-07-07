import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import { RAG_CONFIG } from './models'

interface Section {
  /** Percorso degli heading che contengono la sezione, es. ["Contratto", "Penali"]. */
  path: string[]
  lines: string[]
}

/**
 * Divide il markdown in sezioni delimitate dagli heading, tracciando per
 * ciascuna il percorso gerarchico (H1 › H2 › …). Le righe dentro i blocchi di
 * codice fenced non vengono interpretate come heading.
 */
function splitByHeadings(markdown: string): Section[] {
  const sections: Section[] = [{ path: [], lines: [] }]
  // stack[level - 1] = titolo dell'heading di quel livello attualmente aperto.
  let stack: string[] = []
  let inFence = false

  for (const line of markdown.split('\n')) {
    if (/^(```|~~~)/.test(line.trim())) inFence = !inFence
    // \S dopo \s+ rende il confine deterministico (niente backtracking super-lineare).
    const heading = inFence ? null : /^(#{1,6})\s+(\S.*)$/.exec(line)
    if (heading) {
      const level = heading[1].length
      // Un heading di livello N chiude tutti i livelli più profondi.
      stack = [...stack.slice(0, level - 1), heading[2].trim()]
      sections.push({ path: stack, lines: [line] })
    } else {
      sections[sections.length - 1].lines.push(line)
    }
  }
  return sections.filter((s) => s.lines.join('\n').trim().length > 0)
}

/**
 * Divide il markdown in chunk rispettando la struttura del documento: prima
 * per sezioni (heading), poi per lunghezza dentro ogni sezione. Ogni chunk
 * viene prefissato con il percorso degli heading che lo contengono — versione
 * "light" del contextual retrieval: l'embedding e il modello sanno sempre in
 * quale parte del documento si trova il testo, e le citazioni migliorano.
 */
export async function chunkMarkdown(markdown: string): Promise<string[]> {
  // Lo splitter "markdown" prova a tagliare prima sui separatori più grossi
  // (heading, poi paragrafi, poi righe) e scende di livello solo quando un
  // blocco supera chunkSize: così i chunk restano semanticamente coerenti.
  const splitter = RecursiveCharacterTextSplitter.fromLanguage('markdown', {
    chunkSize: RAG_CONFIG.chunkSize, // lunghezza massima (in caratteri) di un chunk
    chunkOverlap: RAG_CONFIG.chunkOverlap, // coda condivisa tra chunk contigui: evita di spezzare un concetto a metà
  })

  const chunks: string[] = []
  for (const section of splitByHeadings(markdown)) {
    const prefix = section.path.length > 0 ? `[${section.path.join(' › ')}]\n` : ''
    const pieces = await splitter.splitText(section.lines.join('\n'))
    for (const piece of pieces) {
      const clean = piece.trim()
      // Scarta chunk vuoti/di soli spazi: non porterebbero segnale all'embedding.
      if (clean.length > 0) chunks.push(prefix + clean)
    }
  }
  return chunks
}
