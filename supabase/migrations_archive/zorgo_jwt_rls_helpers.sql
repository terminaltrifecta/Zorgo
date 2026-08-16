-- JWT-native RLS helpers for gateway-issued tokens
--
-- Gateway signs tokens with SUPABASE_JWT_SECRET, so Supabase accepts them
-- via setSession(). These helpers read franchise_ids/location_ids directly
-- from the JWT claims, bypassing the permissions table lookup per row.
--
-- All new policies are ADDITIVE — existing permissions-based policies are
-- untouched. A row passes RLS if it satisfies ANY policy.

-- ── uuid columns ──────────────────────────────────────────────────────────────
-- Stable identity for device/site tokens (used as JWT `sub`).

ALTER TABLE devices
  ADD COLUMN IF NOT EXISTS uuid uuid NOT NULL DEFAULT gen_random_uuid();

-- ── JWT claim helpers ─────────────────────────────────────────────────────────
-- STABLE: evaluated once per query, not per row.
-- SECURITY DEFINER: runs as the function owner, safe to call from RLS.

CREATE OR REPLACE FUNCTION jwt_franchise_ids()
RETURNS integer[]
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(
    ARRAY(
      SELECT jsonb_array_elements_text(auth.jwt() -> 'franchise_ids')::integer
    ),
    '{}'::integer[]
  )
$$;

CREATE OR REPLACE FUNCTION jwt_location_ids()
RETURNS integer[]
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(
    ARRAY(
      SELECT jsonb_array_elements_text(auth.jwt() -> 'location_ids')::integer
    ),
    '{}'::integer[]
  )
$$;

-- ── Additive RLS policies ─────────────────────────────────────────────────────
-- Device and site tokens carry franchise_ids[] in claims but have no row in
-- the permissions table, so existing policies don't cover them. These sit
-- alongside existing policies — either condition grants access.

ALTER TABLE public.franchise_branding ENABLE ROW LEVEL SECURITY;

CREATE POLICY "JWT franchise access can read franchise branding"
ON public.franchise_branding
FOR SELECT
TO authenticated
USING (
  franchise_id = ANY(jwt_franchise_ids())
);
