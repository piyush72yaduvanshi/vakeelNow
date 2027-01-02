BEGIN;
-- Remove only already-purged fictional artifact metadata after a bounded grace period.
CREATE POLICY upload_retention_owner_delete ON matter_uploads FOR DELETE TO CURRENT_USER
 USING(state IN ('withdrawn','expired') AND payload IS NULL AND purged_at<=clock_timestamp()-interval '7 days');
CREATE POLICY matter_document_retention_owner_read ON matter_documents FOR SELECT TO CURRENT_USER USING(true);
CREATE POLICY matter_document_retention_owner_delete ON matter_documents FOR DELETE TO CURRENT_USER
 USING(content IS NULL AND withdrawn_at<=clock_timestamp()-interval '7 days');
CREATE FUNCTION public.purge_withdrawn_synthetic_artifacts(p_limit integer)
RETURNS TABLE(uploads integer,documents integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF p_limit IS NULL OR p_limit<1 OR p_limit>100 THEN RAISE EXCEPTION 'Invalid batch size'; END IF;
 WITH due AS (
  SELECT office_id,matter_id,id FROM public.matter_uploads
  WHERE state IN ('withdrawn','expired') AND payload IS NULL AND purged_at<=clock_timestamp()-interval '7 days'
  ORDER BY purged_at,office_id,matter_id,id LIMIT p_limit
 )
 DELETE FROM public.matter_uploads u USING due WHERE u.office_id=due.office_id AND u.matter_id=due.matter_id AND u.id=due.id;
 GET DIAGNOSTICS uploads=ROW_COUNT;
 WITH due AS (
  SELECT office_id,matter_id,id FROM public.matter_documents
  WHERE content IS NULL AND withdrawn_at<=clock_timestamp()-interval '7 days'
  ORDER BY withdrawn_at,office_id,matter_id,id LIMIT p_limit
 )
 DELETE FROM public.matter_documents d USING due WHERE d.office_id=due.office_id AND d.matter_id=due.matter_id AND d.id=due.id;
 GET DIAGNOSTICS documents=ROW_COUNT;
 RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.purge_withdrawn_synthetic_artifacts(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_withdrawn_synthetic_artifacts(integer) TO vn_upload_retention;
CREATE INDEX upload_purge_due ON matter_uploads(purged_at) WHERE state IN ('withdrawn','expired');
CREATE INDEX matter_document_purge_due ON matter_documents(withdrawn_at) WHERE withdrawn_at IS NOT NULL;

-- Metadata-only synthetic delivery queue, no personal destinations or legal content.
CREATE ROLE vn_notification_dispatcher NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE TABLE synthetic_notification_jobs(
 event_id uuid NOT NULL REFERENCES internal_event_receipts(event_id),
 channel text NOT NULL CHECK(channel IN ('email','sms','push')),
 event_type text NOT NULL,
 event_version integer NOT NULL CHECK(event_version>=1),
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','retry','delivered','dead')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 delivered_at timestamptz,
 PRIMARY KEY(event_id,channel),
 CHECK((state='delivered')=(delivered_at IS NOT NULL))
);
CREATE INDEX synthetic_notification_pending ON synthetic_notification_jobs(next_attempt_at,event_id,channel) WHERE state IN ('queued','retry');
ALTER TABLE synthetic_notification_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE synthetic_notification_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY notification_enqueue_owner ON synthetic_notification_jobs FOR INSERT TO CURRENT_USER WITH CHECK(true);
CREATE POLICY notification_dispatch_read ON synthetic_notification_jobs FOR SELECT TO vn_notification_dispatcher USING(true);
CREATE POLICY notification_dispatch_update ON synthetic_notification_jobs FOR UPDATE TO vn_notification_dispatcher
 USING(state IN ('queued','retry') AND attempts<5)
 WITH CHECK(state IN ('retry','delivered','dead'));
GRANT USAGE ON SCHEMA public TO vn_notification_dispatcher;
GRANT SELECT,UPDATE(state,attempts,next_attempt_at,delivered_at) ON synthetic_notification_jobs TO vn_notification_dispatcher;
CREATE FUNCTION public.enqueue_synthetic_notifications()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 INSERT INTO public.synthetic_notification_jobs(event_id,channel,event_type,event_version)
 SELECT NEW.event_id,channel,NEW.event_type,NEW.request_version FROM unnest(ARRAY['email','sms','push']) AS c(channel)
 ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enqueue_synthetic_notifications() FROM PUBLIC;
CREATE TRIGGER enqueue_synthetic_notification_jobs AFTER INSERT ON internal_event_receipts
 FOR EACH ROW EXECUTE FUNCTION public.enqueue_synthetic_notifications();
COMMIT;
