-- Versioned membership lookup. Run with the schema owner, never the API role.
BEGIN;
CREATE FUNCTION public.resolve_request_actor(p_issuer text, p_subject text, p_office uuid)
RETURNS TABLE(user_id uuid, role text, advocate_verified boolean)
LANGUAGE sql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT m.user_id, m.role, m.advocate_verified
  FROM public.app_users u
  JOIN public.memberships m ON m.user_id = u.id
  JOIN public.offices o ON o.id = m.office_id
  WHERE u.issuer = p_issuer AND u.subject = p_subject AND m.office_id = p_office
    AND u.enabled AND m.active AND o.enabled
  FOR SHARE OF m,u,o
$$;
REVOKE ALL ON FUNCTION public.resolve_request_actor(text,text,uuid) FROM PUBLIC;
COMMIT;
