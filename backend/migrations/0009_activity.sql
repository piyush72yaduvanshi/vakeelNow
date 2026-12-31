BEGIN;
-- Participant activity is derived from the existing durable request event ledger.
-- Current assigned counsel and owning client only; unassigned requests are not an inbox.
CREATE POLICY request_events_participant_read ON request_events FOR SELECT USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.document_access',true)='allowed'
 AND EXISTS(SELECT 1 FROM assistance_requests r
  WHERE r.office_id=request_events.office_id AND r.id=request_events.request_id
  AND ((current_setting('vakeelnow.actor_role',true)='client' AND r.client_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid)
   OR (current_setting('vakeelnow.actor_role',true)='advocate' AND r.advocate_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid)))
);
CREATE INDEX request_events_recent ON request_events(office_id,created_at DESC,request_id,request_version);
ALTER TABLE actor_rate_limits DROP CONSTRAINT actor_rate_limits_bucket_check;
ALTER TABLE actor_rate_limits ADD CHECK(bucket IN ('assistant','documents','messages','support','activity'));
COMMIT;
