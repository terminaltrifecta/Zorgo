-- =====================================================
--  RLS POLICIES FOR ZORGO STAGING VECTOR SCHEMA (CLOUD-ENABLED)
--  Run AFTER staging_vector_schema.sql
-- =====================================================

-- Helper to get current authenticated UUID (works for anon too)
CREATE OR REPLACE FUNCTION auth.current_uid() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT auth.uid()
$$;

-- -----------------------------------------------------
-- USER-OWNED TABLES
-- -----------------------------------------------------

-- 1. Unified taste vector row (one per user)
ALTER TABLE staging.user_taste_vectors ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_rw_vectors
ON staging.user_taste_vectors
FOR ALL
USING  (user_id::uuid = auth.current_uid());

CREATE POLICY user_insert_vector
ON staging.user_taste_vectors
FOR INSERT
WITH CHECK (user_id::uuid = auth.current_uid());

-- 2. Taste clouds (many per user)
ALTER TABLE staging.user_taste_clouds ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_rw_clouds
ON staging.user_taste_clouds
FOR ALL
USING  (user_id::uuid = auth.current_uid());

CREATE POLICY user_insert_clouds
ON staging.user_taste_clouds
FOR INSERT
WITH CHECK (user_id::uuid = auth.current_uid());

-- 3. Interactions (now include cloud_id)
ALTER TABLE staging.user_interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_rw_interaction
ON staging.user_interactions
FOR ALL
USING (user_id::uuid = auth.current_uid());

CREATE POLICY user_insert_interaction
ON staging.user_interactions
FOR INSERT
WITH CHECK (user_id::uuid = auth.current_uid());

-- 4. Similarity cache (read-only per owner)
ALTER TABLE staging.vector_similarity_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_read_cache
ON staging.vector_similarity_cache
FOR SELECT
USING (user_id::uuid = auth.current_uid());

-- -----------------------------------------------------
-- SYSTEM / LOOKUP TABLES – read-only for authenticated users
-- -----------------------------------------------------

ALTER TABLE staging.item_flavor_vectors          ENABLE ROW LEVEL SECURITY;
ALTER TABLE staging.user_taste_personalities     ENABLE ROW LEVEL SECURITY;
ALTER TABLE staging.ingredient_vectors           ENABLE ROW LEVEL SECURITY;

CREATE POLICY read_only_items
ON staging.item_flavor_vectors
FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY read_only_personalities
ON staging.user_taste_personalities
FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY read_only_ingredients
ON staging.ingredient_vectors
FOR SELECT USING (auth.role() = 'authenticated');

-- -----------------------------------------------------
-- SERVICE-ROLE BYPASS (optional)
-- -----------------------------------------------------
-- GRANT rls_bypass ON SCHEMA staging TO service_role;

-- Done 