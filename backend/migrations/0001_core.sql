-- Apply using a migration role in staging, not the application pool role.
-- This is the initial schema; there is intentionally no real personal-data seed.
BEGIN;
CREATE TABLE offices (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  enabled boolean NOT NULL DEFAULT true
);
CREATE TABLE app_users (
  id uuid PRIMARY KEY,
  issuer text NOT NULL,
  subject text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  UNIQUE (issuer, subject)
);
CREATE TABLE memberships (
  office_id uuid NOT NULL REFERENCES offices(id),
  user_id uuid NOT NULL REFERENCES app_users(id),
  role text NOT NULL CHECK(role IN ('client','advocate','operator')),
  active boolean NOT NULL DEFAULT true,
  advocate_verified boolean NOT NULL DEFAULT false,
  PRIMARY KEY(office_id,user_id),
  CHECK(role='advocate' OR NOT advocate_verified)
);
CREATE INDEX memberships_user_office ON memberships(user_id,office_id) WHERE active;
CREATE TABLE assistance_requests (
  id uuid PRIMARY KEY,
  office_id uuid NOT NULL REFERENCES offices(id),
  client_id uuid NOT NULL,
  advocate_id uuid,
  service text NOT NULL CHECK(service IN ('court_day','consultation','document_review')),
  court text NOT NULL CHECK(length(court) BETWEEN 1 AND 120),
  hearing_date date NOT NULL,
  summary text NOT NULL CHECK(length(summary) BETWEEN 10 AND 1200),
  scope text NOT NULL DEFAULT '' CHECK(length(scope)<=1500),
  status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','proposed','confirmed','completed','declined','cancelled')),
  version integer NOT NULL DEFAULT 1 CHECK(version>=1),
  consented_at timestamptz NOT NULL,
  synthetic_only boolean NOT NULL DEFAULT true CHECK(synthetic_only),
  created_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds',clock_timestamp()),
  updated_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds',clock_timestamp()),
  UNIQUE(office_id,id),
  FOREIGN KEY (office_id,client_id) REFERENCES memberships(office_id,user_id),
  FOREIGN KEY (office_id,advocate_id) REFERENCES memberships(office_id,user_id),
  CHECK (status NOT IN ('proposed','confirmed','completed') OR (advocate_id IS NOT NULL AND length(scope)>=10))
);
CREATE INDEX requests_office_page ON assistance_requests(office_id,created_at DESC,id DESC);
CREATE INDEX requests_client_page ON assistance_requests(office_id,client_id,created_at DESC,id DESC);
CREATE INDEX requests_advocate_page ON assistance_requests(office_id,advocate_id,created_at DESC,id DESC);
CREATE INDEX requests_office_unassigned ON assistance_requests(office_id,created_at DESC,id DESC) WHERE advocate_id IS NULL;
CREATE TABLE request_idempotency (
  office_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  idempotency_key text NOT NULL CHECK(length(idempotency_key) BETWEEN 8 AND 128),
  payload_digest char(64) NOT NULL,
  request_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(office_id,actor_id,idempotency_key),
  FOREIGN KEY (office_id,actor_id) REFERENCES memberships(office_id,user_id),
  FOREIGN KEY (office_id,request_id) REFERENCES assistance_requests(office_id,id)
);
CREATE TABLE request_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  office_id uuid NOT NULL,
  request_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  kind text NOT NULL,
  request_version integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(office_id,request_id) REFERENCES assistance_requests(office_id,id),
  FOREIGN KEY(office_id,actor_id) REFERENCES memberships(office_id,user_id),
  UNIQUE(office_id,request_id,request_version)
);
CREATE TABLE outbox (
  id uuid PRIMARY KEY,
  office_id uuid NOT NULL,
  request_id uuid NOT NULL,
  request_version integer NOT NULL,
  event_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  published_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  FOREIGN KEY(office_id,request_id) REFERENCES assistance_requests(office_id,id),
  UNIQUE(office_id,request_id,request_version)
);
CREATE INDEX outbox_pending ON outbox(created_at,id) WHERE published_at IS NULL;
-- The repository sets this transaction-local variable only after membership
-- checks. Explicit office filters remain mandatory as a second boundary.
ALTER TABLE assistance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistance_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY office_request_boundary ON assistance_requests
  USING (office_id = nullif(current_setting('vakeelnow.office_id',true),'')::uuid)
  WITH CHECK (office_id = nullif(current_setting('vakeelnow.office_id',true),'')::uuid);
ALTER TABLE request_idempotency ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_idempotency FORCE ROW LEVEL SECURITY;
CREATE POLICY office_idempotency_boundary ON request_idempotency
  USING (office_id = nullif(current_setting('vakeelnow.office_id',true),'')::uuid)
  WITH CHECK (office_id = nullif(current_setting('vakeelnow.office_id',true),'')::uuid);
ALTER TABLE request_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_events FORCE ROW LEVEL SECURITY;
CREATE POLICY office_events_boundary ON request_events
  USING (office_id = nullif(current_setting('vakeelnow.office_id',true),'')::uuid)
  WITH CHECK (office_id = nullif(current_setting('vakeelnow.office_id',true),'')::uuid);
ALTER TABLE outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox FORCE ROW LEVEL SECURITY;
CREATE POLICY office_outbox_boundary ON outbox
  USING (office_id = nullif(current_setting('vakeelnow.office_id',true),'')::uuid)
  WITH CHECK (office_id = nullif(current_setting('vakeelnow.office_id',true),'')::uuid);
COMMIT;
