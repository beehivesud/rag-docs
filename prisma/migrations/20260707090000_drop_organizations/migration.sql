-- Rimozione della feature per-organizzazione (rinviata a un branch dedicato).
-- Reverte le tabelle org introdotte da 20260707081003, MANTENENDO
-- conversation_documents (scope del retrieval per-conversazione, indipendente).
-- Scritta a mano: `migrate dev` richiede conferma interattiva sul drop (perdita
-- dati) e non è eseguibile in ambiente non-interattivo.

-- Org attiva sulla sessione: non più usata.
ALTER TABLE "session" DROP COLUMN IF EXISTS "activeOrganizationId";

-- Tabelle del plugin organization + settings dell'assistente. CASCADE rimuove
-- le foreign key correlate. conversation_documents NON è coinvolta.
DROP TABLE IF EXISTS "organization_settings" CASCADE;
DROP TABLE IF EXISTS "invitation" CASCADE;
DROP TABLE IF EXISTS "member" CASCADE;
DROP TABLE IF EXISTS "organization" CASCADE;
