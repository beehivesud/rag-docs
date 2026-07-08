-- Migration scritta a mano (come le altre migration RAG).
--
-- I chunk migrano dal modello Prisma `document_chunks` al vector store gestito
-- da Mastra (@mastra/pg): la tabella "doc_chunks" con indice ANN HNSW e gli
-- indici btree sui metadata (user_id, document_id) vengono creati a runtime in
-- modo idempotente da `PgVector.createIndex` (vedi src/_lib/rag/store.ts), fuori
-- dal controllo di Prisma.
--
-- Qui si rimuove soltanto la vecchia tabella e i suoi indici (HNSW + GIN FTS),
-- che spariscono con il DROP ... CASCADE. `documents`, `conversations`,
-- `messages` e lo scoping restano su Prisma.
--
-- ATTENZIONE: i chunk/embedding già calcolati NON vengono migrati (schema e
-- strategia di chunking sono cambiati). I documenti esistenti vanno re-ingestati
-- (vedi scripts/reingest.ts).

DROP TABLE IF EXISTS "document_chunks" CASCADE;
