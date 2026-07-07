-- NB: `prisma migrate dev` ha generato in testa un `DROP INDEX
-- "document_chunks_embedding_idx"` — l'indice HNSW su vector, che Prisma non
-- conosce (creato a mano in 20260703120000). Quel DROP è stato RIMOSSO a mano:
-- l'indice deve restare. Stessa accortezza della migration FTS.

-- AlterTable: org attiva sulla sessione (plugin organization di Better Auth)
ALTER TABLE "session" ADD COLUMN     "activeOrganizationId" UUID;

-- CreateTable
CREATE TABLE "organization" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logo" TEXT,
    "metadata" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'member',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizationId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "expiresAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "inviterId" UUID NOT NULL,

    CONSTRAINT "invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "assistant_name" VARCHAR(60),
    "persona" TEXT,
    "language" TEXT NOT NULL DEFAULT 'auto',
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_documents" (
    "conversation_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversation_documents_pkey" PRIMARY KEY ("conversation_id","document_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organization_slug_key" ON "organization"("slug");

-- CreateIndex
CREATE INDEX "member_userId_idx" ON "member"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "member_organizationId_userId_key" ON "member"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "invitation_organizationId_idx" ON "invitation"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "organization_settings_organization_id_key" ON "organization_settings"("organization_id");

-- CreateIndex
CREATE INDEX "conversation_documents_document_id_idx" ON "conversation_documents"("document_id");

-- AddForeignKey
ALTER TABLE "member" ADD CONSTRAINT "member_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member" ADD CONSTRAINT "member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_settings" ADD CONSTRAINT "organization_settings_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_documents" ADD CONSTRAINT "conversation_documents_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "conversation_documents" ADD CONSTRAINT "conversation_documents_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ─── Backfill utenti esistenti ───────────────────────────────────────────────
-- Ogni utente senza membership riceve un'organizzazione personale (owner),
-- con una riga di settings di default. Lo slug 'user-<id>' è deterministico e
-- unico: serve solo a rimappare org→utente entro questa migration.

INSERT INTO "organization" ("id", "name", "slug", "createdAt")
SELECT gen_random_uuid(),
       COALESCE(NULLIF(u."name", ''), split_part(u."email", '@', 1)),
       'user-' || u."id"::text,
       now()
FROM "user" u
WHERE NOT EXISTS (SELECT 1 FROM "member" m WHERE m."userId" = u."id");

INSERT INTO "member" ("id", "organizationId", "userId", "role", "createdAt")
SELECT gen_random_uuid(), o."id", u."id", 'owner', now()
FROM "user" u
JOIN "organization" o ON o."slug" = 'user-' || u."id"::text
WHERE NOT EXISTS (SELECT 1 FROM "member" m WHERE m."userId" = u."id");

INSERT INTO "organization_settings" ("id", "organization_id", "language", "created_at", "updated_at")
SELECT gen_random_uuid(), o."id", 'auto', now(), now()
FROM "organization" o
WHERE o."slug" LIKE 'user-%'
  AND NOT EXISTS (SELECT 1 FROM "organization_settings" s WHERE s."organization_id" = o."id");

-- Sessioni già attive: puntano all'org personale dell'utente (una sola dopo il backfill).
UPDATE "session" s
SET "activeOrganizationId" = m."organizationId"
FROM "member" m
WHERE m."userId" = s."userId" AND s."activeOrganizationId" IS NULL;
