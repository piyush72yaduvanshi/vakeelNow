-- Optional real semantic embedding path. Synthetic approved curation only.
BEGIN;
ALTER TABLE approved_documents ADD COLUMN semantic_embedding vector(1536);
ALTER TABLE approved_documents ADD COLUMN semantic_revision integer;
ALTER TABLE approved_documents ADD CHECK ((semantic_embedding IS NULL)=(semantic_revision IS NULL));
ALTER TABLE approved_documents ADD CHECK (semantic_revision IS NULL OR semantic_revision=version);
CREATE FUNCTION invalidate_semantic_document() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF (NEW.title,NEW.passage,NEW.approved,NEW.version) IS DISTINCT FROM (OLD.title,OLD.passage,OLD.approved,OLD.version) THEN
   NEW.semantic_embedding=NULL; NEW.semantic_revision=NULL;
   NEW.embedding=NULL; NEW.embedding_version=NULL;
   NEW.version=greatest(OLD.version+1,NEW.version);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER document_embedding_invalidation BEFORE UPDATE ON approved_documents FOR EACH ROW EXECUTE FUNCTION invalidate_semantic_document();
-- Shared hard daily admission limit for external synthetic inference.
CREATE TABLE external_inference_budget (
 singleton boolean PRIMARY KEY CHECK(singleton),
 utc_day date NOT NULL,
 hits integer NOT NULL CHECK(hits BETWEEN 1 AND 10000)
);
COMMIT;
