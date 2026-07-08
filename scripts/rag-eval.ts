/**
 * Eval del retrieval RAG: misura recall@finalK e MRR su un dataset di coppie
 * domanda → documenti attesi, usando la stessa pipeline dell'app
 * (condensazione esclusa: si valutano domande già autonome).
 *
 * Uso:
 *   pnpm rag:eval -- --user <email> [--dataset scripts/rag-eval.dataset.json]
 *
 * Il dataset è un JSON locale (vedi rag-eval.dataset.example.json): domande
 * reali sui PROPRI documenti caricati, con i filename che dovrebbero risultare
 * tra le fonti. Da rilanciare dopo ogni modifica ai parametri di RAG_CONFIG
 * (soglie, k, chunking) per confrontare i numeri invece di andare a occhio.
 *
 * NB: gira via tsx con --conditions=react-server così i moduli marcati
 * `server-only` sono importabili fuori da Next.
 */
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { prisma } from '@/_lib/utils/db'
import { retrieveChunks, RAG_CONFIG } from '@/_lib/rag'

const datasetSchema = z
  .array(
    z.object({
      question: z.string().min(1),
      /** Basta che UNO di questi filename compaia nei chunk recuperati (hit). */
      expectedFilenames: z.array(z.string().min(1)).min(1),
    }),
  )
  .min(1)

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      user: { type: 'string' },
      dataset: { type: 'string', default: 'scripts/rag-eval.dataset.json' },
    },
  })
  if (!values.user) {
    throw new Error('Uso: pnpm rag:eval -- --user <email> [--dataset <path>]')
  }

  const user = await prisma.user.findUnique({
    where: { email: values.user },
    select: { id: true },
  })
  if (!user) throw new Error(`Utente non trovato: ${values.user}`)

  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path passato da CLI: è l'input previsto di questo script locale
  const dataset = datasetSchema.parse(JSON.parse(readFileSync(values.dataset, 'utf-8')))

  let hits = 0
  let mrrSum = 0
  for (const [i, testCase] of dataset.entries()) {
    const chunks = await retrieveChunks(user.id, testCase.question)
    // Rank (0-based) del primo chunk proveniente da un documento atteso.
    const rank = chunks.findIndex((c) => testCase.expectedFilenames.includes(c.filename))
    const found = [...new Set(chunks.map((c) => c.filename))]

    if (rank === -1) {
      console.log(`✗ [${i + 1}/${dataset.length}] ${testCase.question}`)
      console.log(`    atteso: ${testCase.expectedFilenames.join(', ')}`)
      console.log(`    trovato: ${found.join(', ') || '(nessun chunk)'}`)
    } else {
      hits += 1
      mrrSum += 1 / (rank + 1)
      console.log(`✓ [${i + 1}/${dataset.length}] ${testCase.question} (rank ${rank + 1})`)
    }
  }

  const recall = ((hits / dataset.length) * 100).toFixed(1)
  console.log(`\nrecall@${RAG_CONFIG.finalK}: ${recall}% (${hits}/${dataset.length})`)
  console.log(`MRR: ${(mrrSum / dataset.length).toFixed(3)}`)
  console.log(
    `config: chunkMaxSize=${RAG_CONFIG.chunkMaxSize} overlap=${RAG_CONFIG.chunkOverlap} ` +
      `retrieveK=${RAG_CONFIG.retrieveK} minSimilarity=${RAG_CONFIG.minSimilarity} efSearch=${RAG_CONFIG.efSearch}`,
  )
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
