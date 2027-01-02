BEGIN;
-- Inert fictional uploads. No API may read the payload, and no scan/release path exists yet.
CREATE TABLE matter_uploads (
 office_id uuid NOT NULL,matter_id uuid NOT NULL,id uuid NOT NULL,author_id uuid NOT NULL,
 filename text NOT NULL CHECK(length(filename) BETWEEN 1 AND 100),
 media_type text NOT NULL CHECK(media_type IN ('application/pdf','image/png')),
 byte_size integer NOT NULL CHECK(byte_size BETWEEN 8 AND 65536),
 sha256 char(64) NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
 payload bytea,
 state text NOT NULL DEFAULT 'quarantined' CHECK(state IN ('quarantined','withdrawn','expired')),
 created_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds',clock_timestamp()),
 expires_at timestamptz NOT NULL DEFAULT (clock_timestamp()+interval '24 hours'),
 purged_at timestamptz,
 synthetic_only boolean NOT NULL DEFAULT true CHECK(synthetic_only),
 PRIMARY KEY(office_id,matter_id,id),
 FOREIGN KEY(office_id,matter_id) REFERENCES assistance_requests(office_id,id),
 FOREIGN KEY(office_id,author_id) REFERENCES memberships(office_id,user_id),
 CHECK((state='quarantined' AND payload IS NOT NULL AND octet_length(payload)=byte_size AND purged_at IS NULL) OR
       (state IN ('withdrawn','expired') AND payload IS NULL AND purged_at IS NOT NULL))
);
CREATE INDEX matter_uploads_page ON matter_uploads(office_id,matter_id,created_at DESC,id DESC);
CREATE INDEX matter_uploads_expiry ON matter_uploads(expires_at) WHERE state='quarantined';
ALTER TABLE matter_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE matter_uploads FORCE ROW LEVEL SECURITY;
CREATE POLICY upload_participant_select ON matter_uploads FOR SELECT USING(
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND current_setting('vakeelnow.document_access',true)='allowed'
 AND EXISTS(SELECT 1 FROM assistance_requests r WHERE r.office_id=matter_uploads.office_id AND r.id=matter_uploads.matter_id
 AND r.advocate_id IS NOT NULL AND nullif(current_setting('vakeelnow.actor_id',true),'')::uuid IN (r.client_id,r.advocate_id))
);
CREATE POLICY upload_participant_insert ON matter_uploads FOR INSERT WITH CHECK(
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND current_setting('vakeelnow.document_access',true)='allowed'
 AND author_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid AND state='quarantined'
 AND expires_at<=clock_timestamp()+interval '24 hours' AND expires_at>clock_timestamp()
 AND EXISTS(SELECT 1 FROM assistance_requests r WHERE r.office_id=matter_uploads.office_id AND r.id=matter_uploads.matter_id
 AND r.advocate_id IS NOT NULL AND r.status IN ('proposed','confirmed') AND author_id IN (r.client_id,r.advocate_id))
);
CREATE POLICY upload_author_withdraw ON matter_uploads FOR UPDATE USING(
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND current_setting('vakeelnow.document_access',true)='allowed'
 AND author_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid AND state='quarantined'
 AND EXISTS(SELECT 1 FROM assistance_requests r WHERE r.office_id=matter_uploads.office_id AND r.id=matter_uploads.matter_id
 AND r.advocate_id IS NOT NULL AND author_id IN (r.client_id,r.advocate_id))
) WITH CHECK(
 office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND current_setting('vakeelnow.document_access',true)='allowed'
 AND author_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid AND state='withdrawn' AND payload IS NULL
);
-- Narrow expiry capability for an isolated maintenance identity. No payload SELECT grants.
CREATE ROLE vn_upload_retention NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE POLICY upload_retention_owner_read ON matter_uploads FOR SELECT TO CURRENT_USER USING(true);
CREATE POLICY upload_retention_owner_update ON matter_uploads FOR UPDATE TO CURRENT_USER USING(state='quarantined' AND expires_at<=clock_timestamp()) WITH CHECK(state='expired' AND payload IS NULL);
CREATE FUNCTION public.expire_matter_uploads(p_limit integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE n integer;
BEGIN
 IF p_limit IS NULL OR p_limit<1 OR p_limit>100 THEN RAISE EXCEPTION 'Invalid batch size'; END IF;
 WITH due AS (
  SELECT office_id,matter_id,id FROM public.matter_uploads
  WHERE state='quarantined' AND expires_at<=clock_timestamp()
  ORDER BY expires_at,office_id,matter_id,id LIMIT p_limit FOR UPDATE SKIP LOCKED
 )
 UPDATE public.matter_uploads u SET payload=NULL,state='expired',purged_at=clock_timestamp()
 FROM due WHERE u.office_id=due.office_id AND u.matter_id=due.matter_id AND u.id=due.id;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.expire_matter_uploads(integer) FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO vn_upload_retention;
GRANT EXECUTE ON FUNCTION public.expire_matter_uploads(integer) TO vn_upload_retention;
ALTER TABLE actor_rate_limits DROP CONSTRAINT actor_rate_limits_bucket_check;
ALTER TABLE actor_rate_limits ADD CHECK(bucket IN ('assistant','documents','messages','support','activity','matter_documents','uploads'));
COMMIT;
