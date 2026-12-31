BEGIN;
-- Fictional support only. No ticket-to-matter link, attachment, identity proof or real case data.
CREATE TABLE support_tickets (
 office_id uuid NOT NULL,
 id uuid NOT NULL,
 requester_id uuid NOT NULL,
 category text NOT NULL CHECK(category IN ('account','privacy','technical','accessibility','feedback')),
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 5 AND 600),
 synthetic_only boolean NOT NULL DEFAULT true CHECK(synthetic_only),
 created_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds',clock_timestamp()),
 PRIMARY KEY(office_id,id),
 FOREIGN KEY(office_id,requester_id) REFERENCES memberships(office_id,user_id)
);
CREATE INDEX support_office_page ON support_tickets(office_id,created_at DESC,id DESC);
CREATE INDEX support_requester_page ON support_tickets(office_id,requester_id,created_at DESC,id DESC);
CREATE TABLE support_resolutions (
 office_id uuid NOT NULL,
 ticket_id uuid NOT NULL,
 resolver_id uuid NOT NULL,
 response text NOT NULL CHECK(length(btrim(response)) BETWEEN 3 AND 600),
 resolved_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds',clock_timestamp()),
 PRIMARY KEY(office_id,ticket_id),
 FOREIGN KEY(office_id,ticket_id) REFERENCES support_tickets(office_id,id),
 FOREIGN KEY(office_id,resolver_id) REFERENCES memberships(office_id,user_id)
);
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets FORCE ROW LEVEL SECURITY;
CREATE POLICY support_ticket_read ON support_tickets FOR SELECT USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND (current_setting('vakeelnow.actor_role',true)='operator'
 OR (current_setting('vakeelnow.actor_role',true) IN ('client','advocate')
 AND requester_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid))
);
CREATE POLICY support_ticket_create ON support_tickets FOR INSERT WITH CHECK (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.actor_role',true) IN ('client','advocate')
 AND requester_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
);
ALTER TABLE support_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_resolutions FORCE ROW LEVEL SECURITY;
CREATE POLICY support_resolution_read ON support_resolutions FOR SELECT USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND EXISTS(SELECT 1 FROM support_tickets t WHERE t.office_id=support_resolutions.office_id AND t.id=support_resolutions.ticket_id)
);
CREATE POLICY support_resolution_create ON support_resolutions FOR INSERT WITH CHECK (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.actor_role',true)='operator'
 AND resolver_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
 AND EXISTS(SELECT 1 FROM support_tickets t WHERE t.office_id=support_resolutions.office_id AND t.id=support_resolutions.ticket_id)
);
-- Operator audit access is metadata-only. Retain the prior append-only write path.
DROP POLICY office_events_boundary ON request_events;
CREATE POLICY request_events_append ON request_events FOR INSERT WITH CHECK (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND actor_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
 AND current_setting('vakeelnow.actor_role',true) IN ('client','advocate')
);
CREATE POLICY request_events_operator_read ON request_events FOR SELECT USING (
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.actor_role',true)='operator'
);
ALTER TABLE actor_rate_limits DROP CONSTRAINT actor_rate_limits_bucket_check;
ALTER TABLE actor_rate_limits ADD CHECK(bucket IN ('assistant','documents','messages','support'));
COMMIT;
