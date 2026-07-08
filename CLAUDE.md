# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Next.js Framework Docs — READ FIRST

@AGENTS.md

## Commands

- `pnpm dev` — start dev server at http://localhost:3000
- `pnpm build` — runs `prisma migrate deploy` then `next build` (applies pending migrations before building)
- `pnpm start` — run the production build
- `pnpm lint` — ESLint
- `pnpm db:seed` — seed the database with test users (admin + user)
- `pnpm prisma migrate dev --name <name>` — create and apply a migration
- `pnpm prisma generate` — regenerate the Prisma client after schema changes (also runs on `postinstall`)
- `pnpm rag:eval` — offline retrieval eval (recall@k / MRR) over a test dataset
- `pnpm rag:reingest` — one-off migration of legacy `document_chunks` into the Mastra vector store

No test runner is configured in this repo; do not assume one exists.

## Architecture

Stack: Next.js 16 App Router, TypeScript (strict), PostgreSQL 17 (pgvector), Prisma ORM 7, Better Auth, TanStack Query, Zod 4, Tailwind 4. Auth + RBAC starter template with a document-RAG chat built on **Mastra** + **Vercel AI SDK** + **Mistral**.

### Authentication (dual-mode)

- **Web**: cookie-based sessions (`better-auth.session_token`), 30-day expiry, 24h sliding window.
- **Mobile**: Bearer token (`Authorization: Bearer <sessionToken>`); the `bearer()` plugin converts it to a cookie internally, so every auth guard works unchanged across both modes.
- **JWT**: short-lived access tokens (15min, EdDSA Ed25519) via `GET /api/auth/token`, key rotation every 7 days — for external microservices only. The app issues tokens but does not verify its own JWTs; consumer-side verification is documented in `docs/jwt-external-services.md`.
- **JWKS**: private keys encrypted with XChaCha20-Poly1305 by Better Auth using `BETTER_AUTH_SECRET`.

Auth config lives in `src/_lib/auth/config.ts` (plugins: `admin()`, `jwt()`, `bearer()`); the client in `src/_lib/auth/client.ts` mirrors them. Login is email + password (Better Auth core `emailAndPassword`); there is no username.

### Middleware (`src/proxy.ts`)

Runs in the Node.js runtime, so it calls `auth.api.getSession()` directly. Responsibilities: route protection (cookie + Bearer detection), session validation for page routes (clears invalid cookies on redirect), CORS preflight for API routes, and redirecting authenticated users away from `/login` and `/register`.

### Feature modules (`src/features/`)

Features: `auth`, `profile`, `users`, `roles`, `chat`, `documents`. Each follows the same layout: `components/` (React client components), `hooks/` (TanStack Query mutations/queries), `interfaces/` (TypeScript types), `client/api.ts` (client-side fetch wrappers), `server/service.ts` (business logic, validation, error handling), and `server/repository.ts` (Prisma data-access layer).

### API routes (`src/app/api/`)

Request flow: route handler → auth guard → Zod validation → service → repository → Prisma. Auth guards `verifyAuthenticated()` and `verifyAdminRole()` are in `src/_lib/auth/auth-guards.ts`. Use `handleApiError()` and `successResponse()` from `@beehivesud/beehive-utils/server`. Better Auth owns all `/api/auth/*` routes via the catch-all `src/app/api/auth/[...all]/route.ts`.

### Shared libraries (`src/_lib/`)

- `auth/` — Better Auth config, guards, client (JWT issuance via Better Auth; consumer-side verification reference in `docs/jwt-external-services.md`)
- `cors/` — `allowed-origins.ts` (pure, cached, no Next.js deps) and `cors-headers.ts` (Next.js-specific)
- `validations/` — Zod schemas composed from atomic validators in `schema-atoms.ts`
- `utils/mappers.ts` — DB entity → API response mapping (strips internal fields)
- `utils/user-operations.ts` — shared user CRUD used by both the users and profile services
- `utils/db.ts` — Prisma singleton
- `logger/` — structured logging via `@beehivesud/beehive-utils`
- `rbac/` — server-side role checks (alternative to auth-guards)
- `rag/` — the RAG pipeline (extraction, chunking, embeddings, vector store, retrieval, reranking, chat); public barrel in `rag/index.ts` (see RAG section)

### RAG (chat over documents)

Retrieval-Augmented Generation chat over user-uploaded documents. Stack: **Mastra** (`@mastra/rag` chunking, `@mastra/pg` `PgVector` store), **Vercel AI SDK** (`@ai-sdk/mistral`), **Mistral** (chat, embeddings, OCR). All code in `src/_lib/rag/`.

- **Ingest** (`ingestDocument`, run in `after()` from the upload route): extraction (`extractor.ts` — PDF → Mistral OCR with pdf-parse fallback; text/markdown/csv → UTF-8) → chunking (`chunking.ts` — `recursive` markdown-aware) → embeddings (`embedMany`) → `upsert` into the `doc_chunks` HNSW index (`store.ts`, dim 1024). Idempotent via `deleteFilter`.
- **Query** (`/api/chat`): follow-up rewrite (`rewrite.ts`) → vector retrieval filtered by `user_id` + optional conversation scope, optional LLM reranking (`retrieval.ts`) → prompt + context (`prompt.ts`) → `streamText`.
- **Multi-tenancy (critical)**: every retrieval ALWAYS filters by `user_id` (vector-store metadata), enforced server-side. Chunks live in the Mastra-managed vector store, NOT in Prisma. Chat sources are returned in the `X-RAG-Sources` response header, so retrieval is deterministic and precedes streaming (no Mastra Agent / vector-query tool).

Full details, design decisions, and trade-offs (dropped hybrid/FTS, reranking cost, why not Workflows/Memory): `docs/rag-architecture.md`.

### RBAC

Two roles, `user` and `admin` (Prisma enum `role_type`), managed by Better Auth's admin plugin. Role assignment/removal goes through `/api/roles/assign` and `/api/roles/remove` (admin-only).

### External package

`@beehivesud/beehive-utils` (private, GitHub Packages) provides `cn()`, the structured logger, Argon2 password hashing, API response helpers, typed error classes, and env validation. Installing it requires a GitHub PAT with `read:packages` scope in `~/.npmrc`.

## Conventions

- Path alias `@/*` maps to `./src/*`.
- The Prisma client is generated to `src/generated/prisma/`; regenerate it after any schema change.
- Compose Zod schemas from the atomic validators in `schema-atoms.ts` rather than redefining primitives.
- Mark server-only modules with `import "server-only"`.
- Passwords are hashed with Argon2 via `@beehivesud/beehive-utils/server` — never roll your own hashing.
- No hardcoded secrets; read configuration from environment variables.

## Code Rules

### Component size

Keep components focused on a single responsibility: presentational ~50–150 lines, form components ~150–220 lines max, smart/page components ~300–400 lines max. If a component grows past its limit, extract sub-components or move logic into hooks.

### TypeScript

No `any` — use precise types, or `unknown` with type guards. Prefer `interface` over `type` for object shapes. Give functions explicit return types, especially service methods. No implicit `any` in parameters.

### Patterns

- Immutability: never mutate inputs; return new objects.
- Validate all user input with Zod schemas.
- Throw the typed errors (`NotFoundError`, `ConflictError`, `ValidationError`, …) from `@beehivesud/beehive-utils/server`.
- Use `async`/`await`; never raw promise chains or callbacks.

### Working in this repo

- Match the patterns already in use; don't introduce new conventions without justification.
- Follow DRY and YAGNI — add an abstraction only after a pattern repeats 2+ times.
- Keep diffs minimal; avoid drive-by refactors unrelated to the task.
- Never disable an ESLint rule or TypeScript check inline (`// @ts-ignore`, `// eslint-disable`) without a comment justifying the exception.
- Update `docs/` when architectural decisions or public APIs change.
