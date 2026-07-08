---
name: verify
description: Recipe to verify changes in this app end-to-end by driving the running dev server (auth, documents, RAG chat) with curl. Use when verifying API/RAG changes at runtime.
---

# Verify: rag-app-v2

## Handle

- Dev server: `pnpm dev` → http://localhost:3000. Check first if one is already
  running (`lsof -i :3000 -sTCP:LISTEN`): `next dev` serves the current working
  tree, so it can be reused as-is.
- Env: `.env` in repo root must have `DATABASE_URL` and `MISTRAL_API_KEY`.
- Seeded test users (`pnpm db:seed`, credentials documented in `prisma/seed.ts`):
  `user@example.com` / `User123!` (role user), `admin@example.com` / `Admin123!`.

## Drive

```bash
# 1. Login (Better Auth) → session cookie
curl -s -c cookies.txt -X POST localhost:3000/api/auth/sign-in/email \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"User123!"}'

# 2. Upload a document (multipart; pdf/txt/md/csv, max 20MB)
curl -s -b cookies.txt -X POST localhost:3000/api/documents \
  -F 'file=@test.txt;type=text/plain'

# 3. Poll until status=ready (ingest runs in after(), ~2s for small txt)
curl -s -b cookies.txt localhost:3000/api/documents

# 4. RAG chat (streams text/plain; sources + conversation id in headers)
curl -s -N -b cookies.txt -D headers.txt -X POST localhost:3000/api/chat \
  -H 'Content-Type: application/json' -d '{"message":"..."}'
# headers: x-conversation-id, x-rag-sources (URI-encoded JSON)

# 5. Persistence check
curl -s -b cookies.txt localhost:3000/api/conversations/<x-conversation-id>
```

## Gotchas / probes worth repeating

- Filenames with non-latin-1 chars (e.g. `€`) exercise the `X-RAG-Sources`
  URI-encoding; the header must stay ASCII and decode back client-side.
- Disconnect probe: `curl --max-time 3` on a long answer, then poll the
  conversation — the full assistant message must still be persisted
  (`consumeStream()` + `onEnd` in `src/app/api/chat/route.ts`).
- Clean up test data via `DELETE /api/documents/[id]` (also removes vectors)
  and `DELETE /api/conversations/[id]`.
