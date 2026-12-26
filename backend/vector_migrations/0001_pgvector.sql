-- Optional extension migration; apply after 0004 with approved extension/DDL role.
-- No external model; only trusted curation can set the synthetic feature vector.
BEGIN;
CREATE EXTENSION IF NOT EXISTS vector;
ALTER TABLE approved_documents ADD COLUMN embedding vector(128);
ALTER TABLE approved_documents ADD COLUMN embedding_version text CHECK(embedding_version='vn-hash-v1');
ALTER TABLE approved_documents ADD CHECK((embedding IS NULL)=(embedding_version IS NULL));
COMMIT;
