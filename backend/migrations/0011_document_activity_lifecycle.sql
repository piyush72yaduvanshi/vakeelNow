BEGIN;
-- Fictional plain-text matter documents, isolated from the curated RAG corpus.
CREATE TABLE matter_documents (
 office_id uuid NOT NULL, matter_id uuid NOT NULL, id uuid NOT NULL, author_id uuid NOT NULL,
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 120),
 content text CHECK(content IS NULL OR (length(btrim(content))>=1 AND octet_length(content)<=8192)),
 synthetic_only boolean NOT NULL DEFAULT true CHECK(synthetic_only),
 created_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds',clock_timestamp()),
 withdrawn_at timestamptz,
 PRIMARY KEY(office_id,matter_id,id),
 FOREIGN KEY(office_id,matter_id) REFERENCES assistance_requests(office_id,id),
 FOREIGN KEY(office_id,author_id) REFERENCES memberships(office_id,user_id),
 CHECK((withdrawn_at IS NULL AND content IS NOT NULL) OR (withdrawn_at IS NOT NULL AND content IS NULL))
);
CREATE INDEX matter_documents_page ON matter_documents(office_id,matter_id,created_at DESC,id DESC);
ALTER TABLE matter_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE matter_documents FORCE ROW LEVEL SECURITY;
CREATE POLICY matter_document_read ON matter_documents FOR SELECT USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.document_access',true)='allowed'
 AND EXISTS(SELECT 1 FROM assistance_requests r WHERE r.office_id=matter_documents.office_id AND r.id=matter_documents.matter_id
 AND r.advocate_id IS NOT NULL AND nullif(current_setting('vakeelnow.actor_id',true),'')::uuid IN (r.client_id,r.advocate_id))
);
CREATE POLICY matter_document_create ON matter_documents FOR INSERT WITH CHECK (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.document_access',true)='allowed'
 AND author_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid AND withdrawn_at IS NULL
 AND EXISTS(SELECT 1 FROM assistance_requests r WHERE r.office_id=matter_documents.office_id AND r.id=matter_documents.matter_id
 AND r.advocate_id IS NOT NULL AND r.status IN ('proposed','confirmed') AND author_id IN (r.client_id,r.advocate_id))
);
CREATE POLICY matter_document_withdraw ON matter_documents FOR UPDATE USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.document_access',true)='allowed'
 AND author_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid AND withdrawn_at IS NULL
 AND EXISTS(SELECT 1 FROM assistance_requests r WHERE r.office_id=matter_documents.office_id AND r.id=matter_documents.matter_id
 AND r.advocate_id IS NOT NULL AND author_id IN (r.client_id,r.advocate_id))
) WITH CHECK (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND author_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
 AND current_setting('vakeelnow.document_access',true)='allowed' AND content IS NULL AND withdrawn_at IS NOT NULL
);
CREATE TABLE activity_read_receipts (
 office_id uuid NOT NULL, actor_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('matter','support')),
 reference_id uuid NOT NULL, version integer NOT NULL CHECK(version>=1),
 read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(office_id,actor_id,kind,reference_id,version),
 FOREIGN KEY(office_id,actor_id) REFERENCES memberships(office_id,user_id),
 CHECK(kind<>'support' OR version=1)
);
ALTER TABLE activity_read_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_read_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY activity_receipt_read ON activity_read_receipts FOR SELECT USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND actor_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
);
CREATE POLICY activity_receipt_create ON activity_read_receipts FOR INSERT WITH CHECK (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND actor_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
 AND ((kind='matter' AND EXISTS(SELECT 1 FROM request_events e WHERE e.office_id=activity_read_receipts.office_id AND e.request_id=activity_read_receipts.reference_id AND e.request_version=activity_read_receipts.version))
 OR (kind='support' AND version=1 AND EXISTS(SELECT 1 FROM support_resolutions r WHERE r.office_id=activity_read_receipts.office_id AND r.ticket_id=activity_read_receipts.reference_id)))
);
ALTER TABLE actor_rate_limits DROP CONSTRAINT actor_rate_limits_bucket_check;
ALTER TABLE actor_rate_limits ADD CHECK(bucket IN ('assistant','documents','messages','support','activity','matter_documents'));
COMMIT;
