-- Only trusted migration/curation role can create, approve, grant or revoke.
BEGIN;
CREATE TABLE approved_documents (
 office_id uuid NOT NULL REFERENCES offices(id),
 id uuid NOT NULL,
 title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
 passage text NOT NULL CHECK(length(passage) BETWEEN 1 AND 1200),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 approved boolean NOT NULL DEFAULT false,
 synthetic_only boolean NOT NULL DEFAULT true CHECK(synthetic_only),
 search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english',title || ' ' || passage)) STORED,
 PRIMARY KEY(office_id,id)
);
CREATE INDEX approved_documents_search ON approved_documents USING gin(search_vector) WHERE approved;
CREATE TABLE document_grants (
 office_id uuid NOT NULL,
 document_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 PRIMARY KEY(office_id,document_id,actor_id),
 FOREIGN KEY(office_id,document_id) REFERENCES approved_documents(office_id,id) ON DELETE CASCADE,
 FOREIGN KEY(office_id,actor_id) REFERENCES memberships(office_id,user_id) ON DELETE CASCADE
);
CREATE INDEX grants_actor ON document_grants(office_id,actor_id,document_id);
ALTER TABLE document_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_grants FORCE ROW LEVEL SECURITY;
CREATE POLICY grant_curator ON document_grants FOR ALL TO CURRENT_USER USING (true) WITH CHECK (true);
CREATE POLICY grant_actor ON document_grants FOR SELECT USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND
 actor_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
);
ALTER TABLE approved_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE approved_documents FORCE ROW LEVEL SECURITY;
CREATE POLICY approved_document_curator ON approved_documents FOR ALL TO CURRENT_USER USING (true) WITH CHECK (true);
CREATE POLICY approved_document_actor ON approved_documents FOR SELECT USING (
 approved AND synthetic_only AND office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND
 current_setting('vakeelnow.document_access',true)='allowed' AND
 EXISTS (SELECT 1 FROM document_grants g WHERE g.office_id=approved_documents.office_id AND g.document_id=approved_documents.id)
);
-- One bounded row per membership/bucket, shared across all API instances.
CREATE TABLE actor_rate_limits (
 office_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 bucket text NOT NULL CHECK(bucket IN ('assistant','documents')),
 window_start timestamptz NOT NULL,
 hits integer NOT NULL CHECK(hits BETWEEN 1 AND 10000),
 PRIMARY KEY(office_id,actor_id,bucket),
 FOREIGN KEY(office_id,actor_id) REFERENCES memberships(office_id,user_id) ON DELETE CASCADE
);
ALTER TABLE actor_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE actor_rate_limits FORCE ROW LEVEL SECURITY;
CREATE POLICY rate_actor ON actor_rate_limits USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND actor_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
) WITH CHECK (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND actor_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
);
COMMIT;
