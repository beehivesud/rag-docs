import { defineConfig, env } from 'prisma/config'
import 'dotenv/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Le migrazioni usano la connessione DIRETTA (non-pooler) quando disponibile —
    // consigliato su Neon. Il runtime dell'app usa DATABASE_URL (pooler) via adapter-pg.
    url: process.env.DIRECT_URL ?? env('DATABASE_URL'),
  },
})
