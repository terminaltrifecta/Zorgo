-- =====================================================
-- ZORGO ML VECTOR SCHEMA FOR STAGING ENVIRONMENT
-- 64-Dimensional Food Recommendation System
-- Links to staging.items and staging.customers
-- =====================================================

-- Enable pgvector extension (run as superuser if needed)
CREATE EXTENSION IF NOT EXISTS vector;

-- =====================================================
-- USER TASTE VECTORS (64-dimensional)
-- =====================================================
CREATE TABLE IF NOT EXISTS staging.user_taste_vectors (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE, -- Format: phone_5551234567
    customer_id BIGINT REFERENCES staging.customers(customer_id),
    
    -- 64-dimensional unified taste vector
    taste_vector vector(64) NOT NULL,
    
    -- Vector segments for analysis (extracted from main vector)
    molecular_segment vector(16), -- Dimensions 0-15: USDA nutritional → taste
    semantic_segment vector(16),  -- Dimensions 16-31: ingredients, cuisines
    contextual_segment vector(16), -- Dimensions 32-47: time, mood, health
    meta_segment vector(16),      -- Dimensions 48-63: confidence, personality
    
    -- User learning metadata
    confidence_score FLOAT DEFAULT 0.0,
    total_interactions INTEGER DEFAULT 0,
    last_interaction_at TIMESTAMP,
    taste_personality TEXT DEFAULT 'balanced', -- balanced, health_conscious, comfort_seeking
    
    -- System metadata
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    vector_version INTEGER DEFAULT 1
);

-- =====================================================
-- ITEM FLAVOR VECTORS (64-dimensional)  
-- =====================================================
CREATE TABLE IF NOT EXISTS staging.item_flavor_vectors (
    id BIGSERIAL PRIMARY KEY,
    item_id INTEGER NOT NULL UNIQUE REFERENCES staging.items(item_id),
    
    -- 64-dimensional item flavor profile
    flavor_vector vector(64) NOT NULL,
    
    -- Flavor segments matching user vector structure
    molecular_profile vector(16), -- Nutritional content → taste impact
    semantic_profile vector(16),  -- Ingredient categories, preparation style
    contextual_profile vector(16), -- Best time/context for this item
    meta_profile vector(16),      -- Popularity, dietary flags, etc.
    
    -- Item metadata
    confidence_score FLOAT DEFAULT 0.0,
    based_on_interactions INTEGER DEFAULT 0,
    last_updated TIMESTAMP DEFAULT NOW(),
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- USER TASTE CLOUDS (per-user centroid clusters)
-- =====================================================
CREATE TABLE IF NOT EXISTS staging.user_taste_clouds (
    cloud_id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    centroid vector(64) NOT NULL,
    interaction_ct INTEGER DEFAULT 0,
    label TEXT DEFAULT 'auto',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, label)
);

-- Indexes for clouds
CREATE INDEX IF NOT EXISTS idx_user_taste_clouds_user_id ON staging.user_taste_clouds(user_id);
CREATE INDEX IF NOT EXISTS idx_user_taste_clouds_centroid
    ON staging.user_taste_clouds USING ivfflat (centroid vector_cosine_ops)
    WITH (lists = 100);

-- =====================================================
-- USER INTERACTIONS (for vector learning)
-- =====================================================
CREATE TABLE IF NOT EXISTS staging.user_interactions (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    item_id INTEGER NOT NULL REFERENCES staging.items(item_id),
    customer_id BIGINT REFERENCES staging.customers(customer_id),
    
    -- Interaction details
    interaction_type TEXT NOT NULL, -- like, dislike, order, view, skip
    quantity INTEGER DEFAULT 1,
    context TEXT, -- breakfast, lunch, dinner, snack
    rating FLOAT, -- explicit rating if provided
    
    -- Vector impact (how much this interaction affects the vector)
    vector_weight FLOAT DEFAULT 1.0, -- 1.0 for explicit, 0.3 for orders, 0.1 for views
    
    interaction_timestamp TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW(),
    cloud_id BIGINT REFERENCES staging.user_taste_clouds(cloud_id)
);

-- =====================================================
-- VECTOR SIMILARITY CACHE (for performance)
-- =====================================================
CREATE TABLE IF NOT EXISTS staging.vector_similarity_cache (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    item_id INTEGER NOT NULL REFERENCES staging.items(item_id),
    
    -- Similarity scores by segment
    molecular_similarity FLOAT,
    semantic_similarity FLOAT, 
    contextual_similarity FLOAT,
    unified_similarity FLOAT, -- Overall similarity score
    
    -- Context-specific similarities
    context_hash TEXT DEFAULT 'default', -- For context-aware caching
    
    -- Cache metadata
    computed_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP DEFAULT (NOW() + INTERVAL '30 minutes'),
    
    UNIQUE(user_id, item_id, context_hash)
);

-- =====================================================
-- TASTE PERSONALITY CLUSTERS
-- =====================================================
CREATE TABLE IF NOT EXISTS staging.user_taste_personalities (
    id BIGSERIAL PRIMARY KEY,
    personality_name TEXT NOT NULL UNIQUE, -- balanced, health_conscious, comfort_seeking
    
    -- Centroid vector for this personality cluster
    centroid_vector vector(64) NOT NULL,
    
    -- Personality characteristics
    description TEXT,
    molecular_bias vector(16), -- Preference toward certain nutritional profiles
    semantic_bias vector(16),  -- Preference toward ingredient types
    contextual_bias vector(16), -- Preference patterns by context
    
    user_count INTEGER DEFAULT 0, -- How many users in this cluster
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- INGREDIENT VECTORS (USDA-based)
-- =====================================================
CREATE TABLE IF NOT EXISTS staging.ingredient_vectors (
    id BIGSERIAL PRIMARY KEY,
    ingredient_name TEXT NOT NULL UNIQUE,
    
    -- Nutritional vector (first 16 dimensions of item vectors)
    nutritional_vector vector(16) NOT NULL,
    
    -- USDA data cache
    usda_data JSONB,
    protein_per_100g FLOAT,
    carbs_per_100g FLOAT,
    fat_per_100g FLOAT,
    fiber_per_100g FLOAT,
    sodium_per_100g FLOAT,
    
    -- Taste impact scores
    umami_intensity FLOAT DEFAULT 0.0,
    saltiness_intensity FLOAT DEFAULT 0.0,
    sweetness_intensity FLOAT DEFAULT 0.0,
    bitterness_intensity FLOAT DEFAULT 0.0,
    sourness_intensity FLOAT DEFAULT 0.0,
    aromatic_intensity FLOAT DEFAULT 0.0,
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

-- Vector similarity indexes (ivfflat for fast approximate search)
CREATE INDEX IF NOT EXISTS idx_user_taste_vectors_vector 
    ON staging.user_taste_vectors USING ivfflat (taste_vector vector_cosine_ops)
    WITH (lists = 100);

CREATE INDEX IF NOT EXISTS idx_item_flavor_vectors_vector
    ON staging.item_flavor_vectors USING ivfflat (flavor_vector vector_cosine_ops)
    WITH (lists = 100);

-- Standard indexes for lookups
CREATE INDEX IF NOT EXISTS idx_user_taste_vectors_user_id ON staging.user_taste_vectors(user_id);
CREATE INDEX IF NOT EXISTS idx_user_taste_vectors_customer_id ON staging.user_taste_vectors(customer_id);
CREATE INDEX IF NOT EXISTS idx_item_flavor_vectors_item_id ON staging.item_flavor_vectors(item_id);
CREATE INDEX IF NOT EXISTS idx_user_interactions_user_id ON staging.user_interactions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_interactions_item_id ON staging.user_interactions(item_id);
CREATE INDEX IF NOT EXISTS idx_similarity_cache_user_item ON staging.vector_similarity_cache(user_id, item_id);
CREATE INDEX IF NOT EXISTS idx_similarity_cache_expires ON staging.vector_similarity_cache(expires_at);
CREATE INDEX IF NOT EXISTS idx_user_interactions_cloud_id ON staging.user_interactions(cloud_id);

-- =====================================================
-- FUNCTIONS FOR REAL-TIME VECTOR OPERATIONS
-- =====================================================

-- Function to update user vector based on interaction
CREATE OR REPLACE FUNCTION staging.update_user_vector_from_interaction(
    p_user_id TEXT,
    p_item_id INTEGER,
    p_interaction_type TEXT,
    p_quantity INTEGER DEFAULT 1,
    p_context TEXT DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
    current_vector   vector(64);
    item_vector      vector(64);
    learning_rate    FLOAT;
    new_vector       vector(64);
    interaction_weight FLOAT;
    -- cloud variables
    v_cloud_id       BIGINT;
    v_distance       FLOAT;
    v_interaction_ct INTEGER;
    distance_threshold CONSTANT FLOAT := 0.25; -- cosine distance threshold
BEGIN
    -- Weight based on interaction type
    interaction_weight := CASE p_interaction_type
        WHEN 'like'    THEN 1.0
        WHEN 'dislike' THEN -1.0
        WHEN 'order'   THEN 0.3 * p_quantity
        WHEN 'view'    THEN 0.1
        ELSE 0.1
    END;

    -- Ensure we have an item vector
    SELECT flavor_vector INTO item_vector
    FROM staging.item_flavor_vectors
    WHERE item_id = p_item_id;
    IF item_vector IS NULL THEN
        RETURN FALSE; -- unknown item → skip
    END IF;

    ------------------------------------------------------
    -- 1. Cloud assignment / creation
    ------------------------------------------------------
    SELECT cloud_id, interaction_ct, (centroid <=> item_vector) AS dist
      INTO v_cloud_id, v_interaction_ct, v_distance
    FROM staging.user_taste_clouds
    WHERE user_id = p_user_id
    ORDER BY centroid <=> item_vector
    LIMIT 1;

    IF v_cloud_id IS NULL OR v_distance > distance_threshold THEN
        -- create new cloud
        INSERT INTO staging.user_taste_clouds (user_id, centroid, interaction_ct)
        VALUES (p_user_id, item_vector, 1)
        RETURNING cloud_id INTO v_cloud_id;
    ELSE
        -- incremental centroid update
        UPDATE staging.user_taste_clouds
        SET centroid = ((centroid * v_interaction_ct) + item_vector) / (v_interaction_ct + 1),
            interaction_ct = v_interaction_ct + 1,
            updated_at = NOW()
        WHERE cloud_id = v_cloud_id;
    END IF;

    ------------------------------------------------------
    -- 2. Unified user-vector update (existing logic)
    ------------------------------------------------------
    SELECT taste_vector INTO current_vector
    FROM staging.user_taste_vectors
    WHERE user_id = p_user_id;

    IF current_vector IS NULL THEN
        INSERT INTO staging.user_taste_vectors (user_id, taste_vector, confidence_score)
        VALUES (p_user_id, '[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]', 0.0);
        current_vector := '[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]';
    END IF;

    learning_rate := 0.1 * (1.0 / (1.0 + (SELECT confidence_score FROM staging.user_taste_vectors WHERE user_id = p_user_id)));

    SELECT ARRAY(
        SELECT current_vector[i] + (learning_rate * interaction_weight * item_vector[i])
        FROM generate_series(1, 64) AS i
    ) INTO new_vector;

    UPDATE staging.user_taste_vectors
    SET taste_vector = new_vector,
        molecular_segment = new_vector[1:16],
        semantic_segment = new_vector[17:32],
        contextual_segment = new_vector[33:48],
        meta_segment = new_vector[49:64],
        confidence_score = LEAST(confidence_score + 0.1, 1.0),
        total_interactions = total_interactions + 1,
        last_interaction_at = NOW(),
        updated_at = NOW()
    WHERE user_id = p_user_id;

    ------------------------------------------------------
    -- 3. Persist the interaction (now with cloud_id)
    ------------------------------------------------------
    INSERT INTO staging.user_interactions (
        user_id, item_id, cloud_id,
        interaction_type, quantity, context, vector_weight)
    VALUES (p_user_id, p_item_id, v_cloud_id,
            p_interaction_type, p_quantity, p_context, interaction_weight);

    -- Invalidate similarity cache for this user (whole-profile cache)
    DELETE FROM staging.vector_similarity_cache WHERE user_id = p_user_id;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Function to get vector recommendations
CREATE OR REPLACE FUNCTION staging.get_vector_recommendations(
    p_user_id TEXT,
    p_limit INTEGER DEFAULT 10,
    p_context TEXT DEFAULT NULL
) RETURNS TABLE (
    item_id INTEGER,
    similarity_score FLOAT,
    molecular_sim FLOAT,
    semantic_sim FLOAT,
    contextual_sim FLOAT
) AS $$
DECLARE
    user_vector vector(64);
BEGIN
    -- Get user vector
    SELECT taste_vector INTO user_vector
    FROM staging.user_taste_vectors
    WHERE user_id = p_user_id;
    
    -- If user doesn't exist, return empty
    IF user_vector IS NULL THEN
        RETURN;
    END IF;
    
    -- Return top similar items using cosine similarity
    RETURN QUERY
    SELECT 
        fv.item_id,
        (1 - (user_vector <=> fv.flavor_vector)) AS similarity_score,
        (1 - (user_vector[1:16] <=> fv.molecular_profile)) AS molecular_sim,
        (1 - (user_vector[17:32] <=> fv.semantic_profile)) AS semantic_sim,
        (1 - (user_vector[33:48] <=> fv.contextual_profile)) AS contextual_sim
    FROM staging.item_flavor_vectors fv
    ORDER BY user_vector <=> fv.flavor_vector
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Function to compute item similarity for a user
CREATE OR REPLACE FUNCTION staging.compute_item_similarity(
    p_user_vector vector(64),
    p_item_id INTEGER
) RETURNS TABLE (
    item_id INTEGER,
    unified_similarity FLOAT,
    molecular_similarity FLOAT,
    semantic_similarity FLOAT,
    contextual_similarity FLOAT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        fv.item_id,
        (1 - (p_user_vector <=> fv.flavor_vector)) AS unified_similarity,
        (1 - (p_user_vector[1:16] <=> fv.molecular_profile)) AS molecular_similarity,
        (1 - (p_user_vector[17:32] <=> fv.semantic_profile)) AS semantic_similarity,
        (1 - (p_user_vector[33:48] <=> fv.contextual_profile)) AS contextual_similarity
    FROM staging.item_flavor_vectors fv
    WHERE fv.item_id = p_item_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- INSERT DEFAULT TASTE PERSONALITIES
-- =====================================================
INSERT INTO staging.user_taste_personalities
(personality_name, centroid_vector, description)
VALUES
-- 64 values exactly ↓↓↓ (added two trailing zeros)
('balanced',
 '[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.5,0.5,0.5,0,0,0,0,0,0,0,0,0,0,0,0,0,0.5,0.5,0.5,0.5,0,0,0,0,0,0,0,0,0,0,0,0.5,0.5,0.5,0.5,0,0,0,0,0,0,0,0,0,0,0,0,0]',
 'Balanced taste preferences with moderate health consciousness'),

-- 64 values exactly ↓ (added one trailing zero)
('health_conscious',
 '[0.2,0.3,0.4,0.1,0.2,0.3,0.1,0.2,  0,0,0,0,0,0,0,0,  0.6,0.4,0.3,0.5,0.6,0.2,0.1,  0,0,0,0,0,0,0,0,0,  0.7,0.6,0.5,0.4,0.3,0.2,0.1,  0,0,0,0,0,0,0,0,  0.8,0.7,0.6,0.5,0.4,0.3,0.2,0.1,  0,0,0,0,0,0,0,0,0]',
 'Strong preference for healthy, nutritious options'),

-- 64 values exactly ↓ (added one trailing zero)
('comfort_seeking',
 '[-0.1,0.1,0.2,0.3,0.4,0.5,0.6,0.4,0.3,0.2,0.1,0,0,0,0,0,0.3,0.4,0.5,0.6,0.4,0.5,0.6,0.5,0.4,0.3,0.2,0.1,0,0,0,0,0.2,0.3,0.4,0.2,0.6,0.7,0.6,0.5,0.4,0.3,0.2,0.1,0,0,0,0.4,0.3,0.2,0.1,0.2,0.3,0.4,0.3,0.2,0.1,0,0,0,0,0,0,0]',
 'Preference for comfort foods and familiar flavors')
ON CONFLICT (personality_name) DO NOTHING;

-- =====================================================
-- TRIGGERS FOR AUTOMATIC UPDATES
-- =====================================================

-- Update timestamp trigger for user_taste_vectors
CREATE OR REPLACE FUNCTION staging.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_taste_vectors_updated_at
    BEFORE UPDATE ON staging.user_taste_vectors
    FOR EACH ROW
    EXECUTE FUNCTION staging.update_updated_at_column();

CREATE TRIGGER update_item_flavor_vectors_updated_at
    BEFORE UPDATE ON staging.item_flavor_vectors
    FOR EACH ROW
    EXECUTE FUNCTION staging.update_updated_at_column();

-- =====================================================
-- PERFORMANCE NOTES
-- =====================================================
-- 1. Vector indexes use ivfflat with 100 lists (adjust based on data size)
-- 2. Similarity cache expires after 30 minutes to balance performance/freshness
-- 3. User vectors are updated in real-time via database functions
-- 4. All operations are optimized for sub-200ms response times
-- 5. 64 dimensions provide optimal balance of expressiveness and performance 

-- =====================================================
-- CLOUD-CENTRIC RECOMMENDATIONS
-- =====================================================
CREATE OR REPLACE FUNCTION staging.get_cloud_recommendations(
    p_cloud_id BIGINT,
    p_limit    INTEGER DEFAULT 10
) RETURNS TABLE (
    item_id INTEGER,
    similarity_score FLOAT,
    molecular_sim FLOAT,
    semantic_sim FLOAT,
    contextual_sim FLOAT
) AS $$
DECLARE
    cloud_vec vector(64);
BEGIN
    SELECT centroid INTO cloud_vec FROM staging.user_taste_clouds WHERE cloud_id = p_cloud_id;
    IF cloud_vec IS NULL THEN
        RETURN;
    END IF;
    RETURN QUERY
    SELECT fv.item_id,
           (1 - (cloud_vec <=> fv.flavor_vector)) AS similarity_score,
           (1 - (cloud_vec[1:16] <=> fv.molecular_profile)) AS molecular_sim,
           (1 - (cloud_vec[17:32] <=> fv.semantic_profile)) AS semantic_sim,
           (1 - (cloud_vec[33:48] <=> fv.contextual_profile)) AS contextual_sim
    FROM staging.item_flavor_vectors fv
    ORDER BY cloud_vec <=> fv.flavor_vector
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql; 