BEGIN;
CREATE ROLE vn_upload_scanner NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE ROLE vn_upload_reviewer NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE ROLE vn_account_eraser NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
ALTER TABLE matter_uploads ADD COLUMN scan_state text NOT NULL DEFAULT 'pending' CHECK(scan_state IN ('pending','clean','blocked','failed')),
 ADD COLUMN scan_attempts integer NOT NULL DEFAULT 0 CHECK(scan_attempts BETWEEN 0 AND 3),
 ADD COLUMN scan_due timestamptz NOT NULL DEFAULT clock_timestamp(),
 ADD COLUMN scanned_at timestamptz,
 ADD COLUMN approved_at timestamptz,
 ADD CHECK((scan_state IN ('clean','blocked','failed'))=(scanned_at IS NOT NULL)),
 ADD CHECK(approved_at IS NULL OR scan_state='clean');
-- Even a broad legacy INSERT grant cannot inject a scan or review verdict.
CREATE POLICY upload_initial_scan ON matter_uploads AS RESTRICTIVE FOR INSERT WITH CHECK(
 scan_state='pending' AND scan_attempts=0 AND scanned_at IS NULL AND approved_at IS NULL AND scan_due<=clock_timestamp());
CREATE INDEX upload_scan_due ON matter_uploads(scan_due) WHERE state='quarantined' AND scan_state='pending';
-- The scanner cannot access the raw table: public participant policies refer to other tables.
CREATE POLICY scanner_owner_update ON matter_uploads FOR UPDATE TO CURRENT_USER USING(
 state='quarantined' AND expires_at>clock_timestamp() AND scan_state='pending' AND scan_attempts<3)
 WITH CHECK(state='quarantined' AND synthetic_only AND approved_at IS NULL);
GRANT USAGE ON SCHEMA public TO vn_upload_scanner,vn_upload_reviewer,vn_account_eraser;
CREATE FUNCTION public.claim_synthetic_upload_scan()
RETURNS TABLE(office_id uuid,matter_id uuid,id uuid,payload bytea,scan_attempts integer)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT u.office_id,u.matter_id,u.id,u.payload,u.scan_attempts FROM public.matter_uploads u
 WHERE u.scan_state='pending' AND u.state='quarantined' AND u.synthetic_only AND u.expires_at>clock_timestamp()
 AND u.scan_due<=clock_timestamp() AND u.scan_attempts<3
 ORDER BY u.scan_due,u.office_id,u.matter_id,u.id LIMIT 1 FOR UPDATE SKIP LOCKED
$$;
CREATE FUNCTION public.finish_synthetic_upload_scan(p_office uuid,p_matter uuid,p_upload uuid,p_attempt integer,p_state text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF p_state IS NULL OR p_state NOT IN ('pending','clean','blocked','failed') OR p_attempt NOT BETWEEN 1 AND 3
 OR (p_state='pending' AND p_attempt=3) OR (p_state='failed' AND p_attempt<>3) THEN RAISE EXCEPTION 'Invalid verdict'; END IF;
 UPDATE public.matter_uploads SET scan_state=p_state,scan_attempts=p_attempt,scan_due=clock_timestamp()+interval '1 minute',
 scanned_at=CASE WHEN p_state='pending' THEN NULL ELSE clock_timestamp() END
 WHERE office_id=p_office AND matter_id=p_matter AND id=p_upload AND state='quarantined' AND synthetic_only
 AND scan_state='pending' AND scan_attempts=p_attempt-1 AND scan_due<=clock_timestamp() AND expires_at>clock_timestamp();
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.claim_synthetic_upload_scan(),public.finish_synthetic_upload_scan(uuid,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_synthetic_upload_scan(),public.finish_synthetic_upload_scan(uuid,uuid,uuid,integer,text) TO vn_upload_scanner;
-- Dedicated reviewer can approve one specific clean, unexpired fictional sample; no raw table access.
CREATE POLICY upload_owner_approve ON matter_uploads FOR UPDATE TO CURRENT_USER
 USING(state='quarantined' AND scan_state='clean' AND expires_at>clock_timestamp() AND synthetic_only)
 WITH CHECK(state='quarantined' AND scan_state='clean' AND expires_at>clock_timestamp() AND synthetic_only);
CREATE FUNCTION public.approve_synthetic_upload(p_office uuid,p_matter uuid,p_upload uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 UPDATE public.matter_uploads SET approved_at=coalesce(approved_at,clock_timestamp())
 WHERE office_id=p_office AND matter_id=p_matter AND id=p_upload AND state='quarantined'
 AND scan_state='clean' AND scanned_at IS NOT NULL AND expires_at>clock_timestamp() AND synthetic_only;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.approve_synthetic_upload(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_synthetic_upload(uuid,uuid,uuid) TO vn_upload_reviewer;
-- Optional download capability: actor context must be set by the verified API transaction.
-- No grant is made automatically. Deploy only following independently verified scanner operation.
CREATE FUNCTION public.read_approved_synthetic_upload(p_office uuid,p_matter uuid,p_upload uuid)
RETURNS TABLE(filename text,payload bytea) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT u.filename,u.payload FROM public.matter_uploads u
 JOIN public.assistance_requests r ON r.office_id=u.office_id AND r.id=u.matter_id
 JOIN public.memberships m ON m.office_id=u.office_id AND m.user_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid
 JOIN public.app_users a ON a.id=m.user_id AND a.enabled
 JOIN public.offices o ON o.id=m.office_id AND o.enabled
 WHERE u.office_id=p_office AND u.matter_id=p_matter AND u.id=p_upload
 AND p_office=nullif(current_setting('vakeelnow.office_id',true),'')::uuid
 AND current_setting('vakeelnow.document_access',true)='allowed'
 AND m.active AND r.advocate_id IS NOT NULL AND ((m.role='client' AND r.client_id=m.user_id)
 OR (m.role='advocate' AND m.advocate_verified AND r.advocate_id=m.user_id))
 AND u.synthetic_only AND u.state='quarantined' AND u.scan_state='clean' AND u.approved_at IS NOT NULL
 AND u.expires_at>clock_timestamp()
$$;
REVOKE ALL ON FUNCTION public.read_approved_synthetic_upload(uuid,uuid,uuid) FROM PUBLIC;

-- Full deletion of an individual fictional account ONLY when all memberships are inactive
-- and no retained shared records refer to it. FK violations abort the entire operation.
CREATE POLICY access_event_owner_erase ON membership_access_events FOR DELETE TO CURRENT_USER USING(true);
CREATE FUNCTION public.erase_inactive_synthetic_account(p_user uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM 1 FROM public.app_users WHERE id=p_user FOR UPDATE;
 IF NOT FOUND THEN RETURN 'not_found'; END IF;
 PERFORM 1 FROM public.memberships WHERE user_id=p_user ORDER BY office_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.memberships WHERE user_id=p_user AND (active OR role='operator')) THEN RETURN 'denied'; END IF;
 BEGIN
  DELETE FROM public.membership_access_events WHERE user_id=p_user;
  DELETE FROM public.memberships WHERE user_id=p_user;
  DELETE FROM public.app_users WHERE id=p_user;
 EXCEPTION WHEN foreign_key_violation THEN RETURN 'retained_shared_records';
 END;
 RETURN 'erased';
END $$;
REVOKE ALL ON FUNCTION public.erase_inactive_synthetic_account(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.erase_inactive_synthetic_account(uuid) TO vn_account_eraser;
COMMIT;
