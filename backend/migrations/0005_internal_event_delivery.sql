-- Run with a role authorized to manage roles and the schema.
-- Dedicated NOLOGIN group: never grant membership to the API role.
BEGIN;
CREATE ROLE vn_outbox_consumer NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
GRANT USAGE ON SCHEMA public TO vn_outbox_consumer;
GRANT SELECT(id,office_id,request_id,request_version,event_type,created_at,published_at,attempts),
 UPDATE(published_at,attempts) ON public.outbox TO vn_outbox_consumer;
CREATE POLICY outbox_consumer_select ON public.outbox FOR SELECT TO vn_outbox_consumer USING (true);
CREATE POLICY outbox_consumer_update ON public.outbox FOR UPDATE TO vn_outbox_consumer
 USING (published_at IS NULL) WITH CHECK (published_at IS NOT NULL);
CREATE TABLE public.internal_event_receipts (
 event_id uuid PRIMARY KEY REFERENCES public.outbox(id),
 office_id uuid NOT NULL,
 request_id uuid NOT NULL,
 request_version integer NOT NULL,
 event_type text NOT NULL,
 delivered_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.internal_event_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internal_event_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY receipt_consumer_select ON public.internal_event_receipts FOR SELECT TO vn_outbox_consumer USING (true);
CREATE POLICY receipt_consumer_insert ON public.internal_event_receipts FOR INSERT TO vn_outbox_consumer WITH CHECK (true);
GRANT SELECT,INSERT ON public.internal_event_receipts TO vn_outbox_consumer;
COMMIT;
