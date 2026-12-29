BEGIN;
CREATE ROLE vn_broker_publisher NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
ALTER TABLE public.internal_event_receipts ADD COLUMN broker_confirmed_at timestamptz;
CREATE INDEX receipt_pending_broker ON public.internal_event_receipts(delivered_at,event_id) WHERE broker_confirmed_at IS NULL;
GRANT USAGE ON SCHEMA public TO vn_broker_publisher;
-- The broker publisher cannot even read office/request IDs or underlying records.
GRANT SELECT(event_id,request_version,event_type,delivered_at,broker_confirmed_at),
 UPDATE(broker_confirmed_at) ON public.internal_event_receipts TO vn_broker_publisher;
CREATE POLICY receipt_broker_select ON public.internal_event_receipts FOR SELECT TO vn_broker_publisher USING (true);
CREATE POLICY receipt_broker_update ON public.internal_event_receipts FOR UPDATE TO vn_broker_publisher
 USING (broker_confirmed_at IS NULL) WITH CHECK (broker_confirmed_at IS NOT NULL);
COMMIT;
