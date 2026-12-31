BEGIN;
CREATE TABLE matter_messages (
 office_id uuid NOT NULL,
 matter_id uuid NOT NULL,
 id uuid NOT NULL,
 sender_id uuid NOT NULL,
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 1 AND 1000),
 synthetic_only boolean NOT NULL DEFAULT true CHECK(synthetic_only),
 created_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds',clock_timestamp()),
 PRIMARY KEY(office_id,matter_id,id),
 FOREIGN KEY(office_id,matter_id) REFERENCES assistance_requests(office_id,id),
 FOREIGN KEY(office_id,sender_id) REFERENCES memberships(office_id,user_id)
);
CREATE INDEX matter_messages_page ON matter_messages(office_id,matter_id,created_at DESC,id DESC);
ALTER TABLE matter_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE matter_messages FORCE ROW LEVEL SECURITY;
CREATE POLICY message_participant_read ON matter_messages FOR SELECT USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.document_access',true)='allowed'
 AND EXISTS(SELECT 1 FROM assistance_requests r WHERE r.office_id=matter_messages.office_id AND r.id=matter_messages.matter_id
 AND r.advocate_id IS NOT NULL
 AND nullif(current_setting('vakeelnow.actor_id',true),'')::uuid IN (r.client_id,r.advocate_id))
);
CREATE POLICY message_participant_write ON matter_messages FOR INSERT WITH CHECK (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND sender_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
 AND current_setting('vakeelnow.document_access',true)='allowed'
 AND EXISTS(SELECT 1 FROM assistance_requests r WHERE r.office_id=matter_messages.office_id AND r.id=matter_messages.matter_id
 AND r.advocate_id IS NOT NULL AND r.status IN ('proposed','confirmed')
 AND sender_id IN (r.client_id,r.advocate_id))
);
ALTER TABLE actor_rate_limits DROP CONSTRAINT actor_rate_limits_bucket_check;
ALTER TABLE actor_rate_limits ADD CHECK(bucket IN ('assistant','documents','messages'));
COMMIT;
