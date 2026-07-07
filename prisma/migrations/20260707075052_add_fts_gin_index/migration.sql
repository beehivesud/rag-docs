-- Migration scritta a mano (come 20260703120000_add_rag_pgvector): gli indici
-- a espressione, come l'HNSW su vector, non sono rappresentabili nello schema
-- Prisma. NB: un eventuale `prisma migrate dev` proporrà di droppare questi
-- indici — rimuovere sempre quei DROP dalla migration generata.

-- Indice GIN a espressione per il ramo lessicale della hybrid search (fusione
-- RRF in src/_lib/rag/retrieval.ts). Config 'simple' (niente stemming né
-- stopword, language-agnostic): questo ramo serve i match esatti — codici,
-- sigle, nomi propri — che la ricerca vettoriale perde; la semantica resta al
-- ramo vettoriale (indice HNSW). La stessa espressione va ripetuta identica
-- nella query WHERE/ORDER BY per sfruttare l'indice.
CREATE INDEX "document_chunks_content_fts_idx"
  ON "document_chunks"
  USING GIN (to_tsvector('simple', "content"));
