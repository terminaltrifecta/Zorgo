-- franchise_feature_config was left out of the JWT-native RLS rollout in
-- zorgo_jwt_rls_helpers.sql, which only covered franchise_branding.
--
-- The existing `authenticated` policy calls is_authenticated(), which requires
-- auth.uid() plus a matching row in `permissions`. Device and site tokens have
-- neither — they carry franchise_ids[] in JWT claims — so the POS reads nothing
-- and every feature config silently resolves to null. Websites were unaffected
-- because they read as `anon`, which has a permissive policy.
--
-- Additive: rows pass RLS if they satisfy ANY policy, so the existing
-- permissions-based policy is untouched.

CREATE POLICY "JWT franchise access can read feature config"
ON public.franchise_feature_config
FOR SELECT
TO authenticated
USING (
  franchise_id = ANY(jwt_franchise_ids())
);
