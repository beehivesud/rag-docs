# RAG App — Next.js + Better Auth + pgvector + Mistral

Applicazione RAG (Retrieval-Augmented Generation) costruita sul **template Beehive** (Next.js 16 + Better Auth + RBAC). Ogni utente carica i propri documenti, che vengono estratti, suddivisi in chunk ed embeddati in PostgreSQL con l'estensione **pgvector**; la chat risponde recuperando i chunk più pertinenti — **sempre filtrati per utente** — e passandoli a un LLM Mistral. LLM ed embeddings usano il **free tier di Mistral**; l'estrazione dei PDF è locale e gratuita (pdf-parse).

## Caratteristiche Principali

- **RAG per-utente**: upload documenti (PDF con testo, txt, markdown, CSV), estrazione → chunking → embedding, chat con retrieval per similarità coseno (pgvector + indice HNSW), streaming della risposta e citazione delle fonti. Il retrieval è **sempre** filtrato per `user_id`.
- **Autenticazione Dual-Mode**: login email + password via **Better Auth**, con sessioni cookie (web) e Bearer token (mobile); emissione JWT (EdDSA) per microservizi esterni.
- **Sistema RBAC Completo**: ruoli `user` e `admin` gestiti dall'admin plugin di Better Auth.
- **Gestione Utenti**: interfaccia amministrativa per creare, modificare ed eliminare utenti e profili.
- **Dark Mode Integrato**: tema chiaro/scuro con persistenza delle preferenze.
- **Database Relazionale**: PostgreSQL 17 con Prisma ORM 7 (adapter `@prisma/adapter-pg`) per migrazioni e query type-safe.
- **Validazione Robusta**: Zod con validatori atomici riutilizzabili per form e API.
- **Data Fetching Moderno**: TanStack Query per caching, invalidazione e stato server ottimizzati.

## Stack Tecnologico

- **Frontend**: Next.js 16 (App Router), React 19, TailwindCSS 4, Radix UI, React Hook Form, Lucide Icons
- **Backend**: PostgreSQL 17 + pgvector, Prisma ORM 7, Better Auth (JWT + Bearer + RBAC), Argon2 (password hashing)
- **RAG**: LangChain (`@langchain/mistralai`, `@langchain/textsplitters`), pdf-parse
- **Validazione**: Zod 4, TypeScript 5 (strict mode)
- **State Management**: TanStack Query 5 con React Query DevTools
- **Utilities**: @beehivesud/beehive-utils (GitHub Packages, include la utility `cn`), class-variance-authority

## Prerequisiti

- **Node.js** 20+ e **pnpm** 9+
- **PostgreSQL** 17+ con **pgvector** — consigliato **Neon** (pgvector nativo, branch per dev)
- Account **Mistral** (free tier) per la API key: https://console.mistral.ai → API Keys
- File `.env` con variabili (vedi `.env.example`):
  - `DATABASE_URL`: stringa di connessione PostgreSQL
  - `BETTER_AUTH_SECRET`: chiave segreta per Better Auth (`openssl rand -base64 32`)
  - `BETTER_AUTH_URL`: URL base dell'applicazione
  - `CORS_ALLOWED_ORIGINS`: origini consentite per CORS (opzionale, comma-separated)
  - `MISTRAL_API_KEY`: chiave Mistral

## Setup Rapido

1. **Installa dipendenze**
   Esegui `pnpm install` dalla root del progetto

2. **Configura variabili ambiente**
   Copia `.env.example` in `.env` e compila i valori richiesti

3. **Crea database e applica migrazioni**
   Esegui `pnpm prisma migrate deploy` (o `pnpm prisma migrate dev`) per creare lo schema PostgreSQL e abilitare pgvector

4. **Popola dati iniziali**
   Esegui `pnpm db:seed` per creare utenti di test e ruoli (admin e user)

5. **Avvia server di sviluppo**
   Esegui `pnpm dev` e apri http://localhost:3000

## Script Principali

- `pnpm dev` — avvia server di sviluppo con hot reload
- `pnpm build` — applica le migrazioni (`prisma migrate deploy`) e crea la build di produzione
- `pnpm start` — avvia server production (dopo build)
- `pnpm lint` — ESLint
- `pnpm typecheck` — type-check con `tsc --noEmit`
- `pnpm db:seed` — popola il database con dati di esempio
- `pnpm prisma migrate dev --name <name>` — crea e applica una migrazione

## Come funziona il RAG

1. **Upload** (`POST /api/documents`): il file viene validato (tipo/dimensione) e salvato con stato `pending`; parte la pipeline di ingest.
2. **Ingest** (`src/_lib/rag/ingest.ts`): estrazione → chunking (`RecursiveCharacterTextSplitter`) → embedding a batch (con throttling per il free tier) → inserimento dei chunk con relativo vettore. Stato finale `ready` o `failed`.
3. **Estrazione** (`src/_lib/rag/extractor.ts`): locale — `pdf-parse` per i PDF con testo, UTF-8 per txt/markdown/CSV. Nessun OCR: i PDF scansionati o le immagini non sono supportati.
4. **Retrieval** (`src/_lib/rag/retrieval.ts`): ricerca per similarità coseno (`<=>`, indice HNSW) **filtrata per `user_id`**.
5. **Chat** (`POST /api/chat`): retrieval + system prompt vincolato al contesto + storico conversazione, risposta in streaming e persistenza dei messaggi con le fonti citate.

> La dimensione dell'embedding (`vector(1024)`, modello `mistral-embed`) è cablata nello schema Prisma. Cambiare modello di embeddings richiede una nuova migration e un re-embedding dell'intero corpus.

## Libreria @beehivesud/beehive-utils

La libreria `@beehivesud/beehive-utils` è un pacchetto interno pubblicato su GitHub Packages che fornisce utilità condivise per progetti Beehive Sud: gestione classi CSS (`cn`), logging strutturato, hashing password con Argon2, response API standardizzate, error classes type-safe e validazione delle environment variables.

### Installazione e Configurazione

La libreria richiede autenticazione per accedere al registry privato GitHub Packages. Il file `.npmrc` nella root configura automaticamente il registry per lo scope `@beehivesud`.

1. **Genera un GitHub Personal Access Token** (classic) con permesso `read:packages`.
2. **Configura il token globalmente** in `~/.npmrc`: `//npm.pkg.github.com/:_authToken=<tuo_token>`.
3. **Alternativa CI/CD**: imposta la variabile `NPM_TOKEN`; il `.npmrc` del progetto la usa via `${NPM_TOKEN}`.
4. **Installa**: `pnpm install`.

## Architettura

Struttura modulare con separazione client/server:

- **src/app**: routes Next.js (App Router). API RAG: `api/documents`, `api/documents/[id]`, `api/chat`, `api/conversations`, `api/conversations/[id]`.
- **src/components**: componenti UI riutilizzabili (Radix UI + Tailwind)
- **src/features**: moduli per dominio (`auth`, `profile`, `users`, `roles`, `chat`, `documents`) — ciascuno con `components/`, `hooks/`, `interfaces/`, `client/`
- **src/\_lib/auth**: configurazione Better Auth, guards (`verifyAuthenticated`, `verifyAdminRole`), client
- **src/\_lib/rag**: motore RAG — `models` (client Mistral/embeddings), `extractor`, `chunking`, `ingest`, `retrieval`, `chat`
- **src/\_lib/cors**: CORS headers e preflight handling
- **src/\_lib/validations**: schema Zod atomici
- **src/generated/prisma**: client Prisma generato automaticamente
- **prisma**: schema database (con i modelli RAG `documents`, `document_chunks`, `conversations`, `messages`) e migrazioni

## Sicurezza

- Password hashate con **Argon2** (algoritmo vincitore PHC)
- Sessioni database-backed con **Better Auth** (30 giorni, sliding window)
- **JWT** firmati con EdDSA (Ed25519), key rotation automatica ogni 7 giorni; chiavi private JWKS cifrate con XChaCha20-Poly1305
- Security headers (X-Frame-Options, HSTS, nosniff, Referrer-Policy, Permissions-Policy) in `next.config.ts`
- Validazione input lato server con **Zod** su tutte le API routes
- Controllo accessi basato su ruoli (RBAC) con middleware Next.js (`src/proxy.ts`)
- Isolamento per-utente del RAG: documenti, chunk e conversazioni sono sempre vincolati a `user_id`
- Supporto **Bearer token** per app mobile e CORS configurabile per origini esterne
