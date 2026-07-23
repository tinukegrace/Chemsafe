
-- Move has_role() into a non-API-exposed schema so it can no longer be invoked
-- directly by any signed-in user via PostgREST's RPC endpoint (it accepts an
-- arbitrary _user_id and, being SECURITY DEFINER, bypasses the RLS on
-- user_roles that would otherwise restrict a user to their own row). It
-- remains usable from RLS policy expressions, which is why it was SECURITY
-- DEFINER in the first place (avoids recursive RLS on user_roles).
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION private.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated;

-- Repoint the chemicals policies at the new, non-exposed function.
DROP POLICY "Creators or admins can update chemicals" ON public.chemicals;
CREATE POLICY "Creators or admins can update chemicals"
  ON public.chemicals FOR UPDATE TO authenticated
  USING (auth.uid() = created_by OR private.has_role(auth.uid(), 'administrator'))
  WITH CHECK (auth.uid() = created_by OR private.has_role(auth.uid(), 'administrator'));

DROP POLICY "Admins can delete chemicals" ON public.chemicals;
CREATE POLICY "Admins can delete chemicals"
  ON public.chemicals FOR DELETE TO authenticated
  USING (private.has_role(auth.uid(), 'administrator'));

-- Retire the old, publicly-callable version.
DROP FUNCTION public.has_role(uuid, public.app_role);

-- Contact details: a profile row should only be readable by its owner or an
-- administrator, not by every signed-in user (name/email/phone/department).
DROP POLICY "Profiles are viewable by authenticated users" ON public.profiles;
CREATE POLICY "Users view own profile, admins view all"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR private.has_role(auth.uid(), 'administrator'));

-- Chemical audit log: only the acting user (their own actions) or an
-- administrator (full trail) should be able to read entries.
DROP POLICY "Authenticated can view audit log" ON public.chemical_audit_log;
CREATE POLICY "Actors view own entries, admins view all"
  ON public.chemical_audit_log FOR SELECT TO authenticated
  USING (auth.uid() = actor_id OR private.has_role(auth.uid(), 'administrator'));
