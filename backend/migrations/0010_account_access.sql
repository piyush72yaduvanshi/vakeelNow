BEGIN;
-- Synthetic self-service membership suspension, not deletion or IdP revocation.
-- Audit is append-only from the dedicated definer; API cannot read or write it directly.
CREATE TABLE membership_access_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 office_id uuid NOT NULL,
 user_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind='self_suspended'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(office_id,user_id) REFERENCES memberships(office_id,user_id)
);
ALTER TABLE membership_access_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE membership_access_events FORCE ROW LEVEL SECURITY;
CREATE POLICY access_event_owner ON membership_access_events FOR INSERT TO CURRENT_USER WITH CHECK (true);
CREATE POLICY access_event_owner_read ON membership_access_events FOR SELECT TO CURRENT_USER USING (true);
CREATE FUNCTION public.suspend_own_membership(p_issuer text,p_subject text,p_office uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE target_id uuid; target_role text; target_active boolean;
BEGIN
 SELECT m.user_id,m.role,m.active INTO target_id,target_role,target_active
 FROM public.memberships m JOIN public.app_users u ON u.id=m.user_id JOIN public.offices o ON o.id=m.office_id
 WHERE u.issuer=p_issuer AND u.subject=p_subject AND m.office_id=p_office AND u.enabled AND o.enabled
 FOR UPDATE OF m;
 IF NOT FOUND OR target_role NOT IN ('client','advocate') THEN RETURN 'denied'; END IF;
 IF NOT target_active THEN RETURN 'already_suspended'; END IF;
 -- Restrict the owner's RLS visibility to this office; do not use this function for anything else.
 PERFORM set_config('vakeelnow.office_id',p_office::text,true);
 PERFORM set_config('vakeelnow.actor_id',target_id::text,true);
 IF EXISTS(SELECT 1 FROM public.assistance_requests r WHERE r.office_id=p_office
 AND r.status IN ('submitted','proposed','confirmed') AND
 ((target_role='client' AND r.client_id=target_id) OR (target_role='advocate' AND r.advocate_id=target_id))) THEN
  RETURN 'open_matters';
 END IF;
 IF target_role='advocate' AND EXISTS(SELECT 1 FROM public.counsel_tasks t WHERE t.office_id=p_office AND t.owner_id=target_id AND t.status<>'done') THEN RETURN 'open_matters'; END IF;
 UPDATE public.memberships SET active=false WHERE office_id=p_office AND user_id=target_id AND active;
 INSERT INTO public.membership_access_events(office_id,user_id,kind) VALUES(p_office,target_id,'self_suspended');
 RETURN 'suspended';
END $$;
REVOKE ALL ON FUNCTION public.suspend_own_membership(text,text,uuid) FROM PUBLIC;
COMMIT;
