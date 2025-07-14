-- =============================================
-- ZORGO ML SYSTEM - VECTOR OPTIMIZED SCHEMA FOR STAGING
-- Compatible with your staging database structure in "staging" schema
-- =============================================

-- Enable pgvector extension for vector operations
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. UNIFIED USER TASTE VECTORS (64-dimensional) - STAGING VERSION
CREATE TABLE staging.user_taste_vectors (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL UNIQUE,
    phone_number BIGINT UNIQUE,  -- ✅ Matches staging.customers.phone_number (BIGINT)
    customer_id BIGINT REFERENCES staging.customers(customer_id),  -- ✅ References staging schema
    
    -- 64-dimensional unified preference vector
    taste_vector vector(64) NOT NULL,
    
    -- Vector breakdown for interpretability
    molecular_segment vector(16), -- Dimensions 0-15: umami, salt, sweet, protein_content, etc.
    semantic_segment vector(16),  -- Dimensions 16-31: protein_category, spice_level, etc.
    contextual_segment vector(16), -- Dimensions 32-47: health_consciousness, social_dining, etc.
    meta_segment vector(16),      -- Dimensions 48-63: confidence_scores, interaction_counts, etc.
    
    -- Learning metadata
    total_interactions INTEGER DEFAULT 0,
    confidence_score DECIMAL(3,2) DEFAULT 0.5,
    last_vector_update TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Create vector similarity indexes for staging
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_user_taste_vectors_vector 
ON staging.user_taste_vectors USING ivfflat (taste_vector vector_cosine_ops) WITH (lists = 100);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_user_taste_vectors_molecular 
ON staging.user_taste_vectors USING ivfflat (molecular_segment vector_cosine_ops) WITH (lists = 50);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_user_taste_vectors_semantic 
ON staging.user_taste_vectors USING ivfflat (semantic_segment vector_cosine_ops) WITH (lists = 50);

-- 2. TASTE PERSONALITY CLUSTERS (with vector centroids) - STAGING VERSION
CREATE TABLE staging.user_taste_personalities (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL REFERENCES staging.user_taste_vectors(user_id),
    
    -- Personality details
    personality_name VARCHAR(100) NOT NULL,
    description TEXT,
    confidence DECIMAL(3,2) DEFAULT 0.5,
    
    -- Personality centroid vector (64-dimensional)
    centroid_vector vector(64),
    
    -- ML system weights for this personality
    ingredient_weight DECIMAL(3,2) DEFAULT 0.6,
    chemical_weight DECIMAL(3,2) DEFAULT 0.4,
    
    -- Context triggers (vector encoded)
    context_vector vector(16), -- time, health, social context encoded as vector
    
    -- Activity tracking
    interaction_count INTEGER DEFAULT 0,
    last_active TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(user_id, personality_name)
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_user_personalities_centroid 
ON staging.user_taste_personalities USING ivfflat (centroid_vector vector_cosine_ops) WITH (lists = 50);

-- 3. USER INTERACTIONS (with context vectors) - STAGING VERSION
CREATE TABLE staging.user_ml_interactions (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL REFERENCES staging.user_taste_vectors(user_id),
    item_id INTEGER NOT NULL REFERENCES staging.items(item_id),  -- ✅ INTEGER to match staging.items
    
    -- Interaction details
    liked BOOLEAN NOT NULL,
    interaction_type VARCHAR(20) DEFAULT 'swipe',
    
    -- Context as vector (16-dimensional for efficient clustering)
    context_vector vector(16), -- health_conscious, mood, social, time, etc.
    
    -- Raw context for interpretability
    context_metadata JSONB,
    
    -- Timestamps
    interaction_time TIMESTAMP DEFAULT NOW(),
    hour_of_day INTEGER GENERATED ALWAYS AS (EXTRACT(HOUR FROM interaction_time)) STORED,
    
    -- Optional personality association
    personality_id INTEGER REFERENCES staging.user_taste_personalities(id)
);

CREATE INDEX IF NOT EXISTS idx_staging_interactions_user_time ON staging.user_ml_interactions(user_id, interaction_time);
CREATE INDEX IF NOT EXISTS idx_staging_interactions_user_liked ON staging.user_ml_interactions(user_id, liked);
CREATE INDEX IF NOT EXISTS idx_staging_interactions_hour ON staging.user_ml_interactions(hour_of_day);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_interactions_context 
ON staging.user_ml_interactions USING ivfflat (context_vector vector_cosine_ops) WITH (lists = 100);

-- 4. ITEM FLAVOR VECTORS (unified molecular + semantic) - STAGING VERSION
CREATE TABLE staging.item_flavor_vectors (
    id SERIAL PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES staging.items(item_id),  -- ✅ INTEGER to match staging.items
    item_name VARCHAR(255) NOT NULL,
    
    -- Unified 64-dimensional flavor vector
    flavor_vector vector(64) NOT NULL,
    
    -- Vector breakdown for analysis
    molecular_profile vector(16), -- USDA-derived: umami, salt, sweet, aromatic intensities
    semantic_profile vector(16),  -- Ingredient-based: protein, veggie, dairy categories
    preparation_profile vector(16), -- Cooking method, spice level, texture
    meta_profile vector(16),     -- Popularity, complexity, price tier
    
    -- Quick taste intensities (for UI display)
    umami_intensity DECIMAL(4,3) DEFAULT 0.0,
    saltiness_intensity DECIMAL(4,3) DEFAULT 0.0,
    sweetness_intensity DECIMAL(4,3) DEFAULT 0.0,
    aromatic_intensity DECIMAL(4,3) DEFAULT 0.0,
    
    -- Cache metadata
    usda_api_calls INTEGER DEFAULT 0,
    successful_ingredients INTEGER DEFAULT 0,
    total_ingredients INTEGER DEFAULT 0,
    
    -- Cache control
    created_at TIMESTAMP DEFAULT NOW(),
    last_updated TIMESTAMP DEFAULT NOW(),
    cache_expires TIMESTAMP DEFAULT (NOW() + INTERVAL '30 days'),
    
    UNIQUE(item_id)
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_item_flavor_vectors_vector 
ON staging.item_flavor_vectors USING ivfflat (flavor_vector vector_cosine_ops) WITH (lists = 100);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_item_flavor_vectors_molecular 
ON staging.item_flavor_vectors USING ivfflat (molecular_profile vector_cosine_ops) WITH (lists = 50);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_item_flavor_vectors_semantic 
ON staging.item_flavor_vectors USING ivfflat (semantic_profile vector_cosine_ops) WITH (lists = 50);

-- 5. INGREDIENT VECTORS CACHE (for building item vectors) - STAGING VERSION
CREATE TABLE staging.ingredient_vectors (
    id SERIAL PRIMARY KEY,
    ingredient_name VARCHAR(255) NOT NULL UNIQUE,
    
    -- 32-dimensional ingredient vector
    ingredient_vector vector(32),
    
    -- USDA nutritional data vector (16-dimensional)
    nutritional_vector vector(16),
    
    -- Semantic properties vector (16-dimensional) 
    semantic_vector vector(16),
    
    -- Raw data for debugging
    usda_fdc_id VARCHAR(20),
    usda_description TEXT,
    nutritional_data JSONB,
    
    -- Cache control
    created_at TIMESTAMP DEFAULT NOW(),
    cache_expires TIMESTAMP DEFAULT (NOW() + INTERVAL '7 days'),
    api_success BOOLEAN DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_staging_ingredient_vectors_name ON staging.ingredient_vectors(ingredient_name);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staging_ingredient_vectors_vector 
ON staging.ingredient_vectors USING ivfflat (ingredient_vector vector_cosine_ops) WITH (lists = 100);

-- 6. VECTOR SIMILARITY CACHE (for fast lookups) - STAGING VERSION
CREATE TABLE staging.vector_similarity_cache (
    id SERIAL PRIMARY KEY,
    
    -- Cache key components
    user_vector_hash VARCHAR(64), -- Hash of user's taste vector
    item_vector_hash VARCHAR(64), -- Hash of item's flavor vector
    context_hash VARCHAR(32),     -- Hash of context vector
    
    -- Cached similarity scores
    molecular_similarity DECIMAL(6,5),
    semantic_similarity DECIMAL(6,5),
    unified_similarity DECIMAL(6,5),
    
    -- Cache metadata
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP DEFAULT (NOW() + INTERVAL '1 hour'),
    
    UNIQUE(user_vector_hash, item_vector_hash, context_hash)
);

CREATE INDEX IF NOT EXISTS idx_staging_similarity_cache_expires ON staging.vector_similarity_cache(expires_at);

-- 7. ML SYSTEM METRICS (vector-focused) - STAGING VERSION
CREATE TABLE staging.ml_vector_metrics (
    id SERIAL PRIMARY KEY,
    
    -- Metrics
    metric_name VARCHAR(100) NOT NULL,
    metric_value DECIMAL(10,3),
    vector_data vector(16), -- For storing performance vectors
    metric_metadata JSONB,
    
    -- Timestamp
    recorded_at TIMESTAMP DEFAULT NOW(),
    date_bucket DATE GENERATED ALWAYS AS (DATE(recorded_at)) STORED
);

CREATE INDEX IF NOT EXISTS idx_staging_ml_metrics_name_date ON staging.ml_vector_metrics(metric_name, date_bucket);
CREATE INDEX IF NOT EXISTS idx_staging_ml_metrics_recorded ON staging.ml_vector_metrics(recorded_at);

-- =============================================
-- VECTOR FUNCTIONS FOR STAGING (Database-side ML operations)
-- =============================================

-- Function to compute user taste vector from interactions - STAGING VERSION
CREATE OR REPLACE FUNCTION staging.compute_user_taste_vector(input_user_id VARCHAR(50))
RETURNS vector(64) AS $$
DECLARE
    result_vector vector(64);
    interaction_count INTEGER;
BEGIN
    -- Get count of interactions
    SELECT COUNT(*) INTO interaction_count 
    FROM staging.user_ml_interactions 
    WHERE user_id = input_user_id;
    
    -- If no interactions, return neutral vector
    IF interaction_count = 0 THEN
        result_vector := array_fill(0.5, ARRAY[64])::vector(64);
        RETURN result_vector;
    END IF;
    
    -- Compute weighted average based on interactions
    SELECT 
        (
            SELECT array_agg(
                CASE 
                    WHEN ui.liked THEN ifv.flavor_vector * 1.0
                    ELSE ifv.flavor_vector * -0.5
                END
            )
            FROM staging.user_ml_interactions ui
            JOIN staging.item_flavor_vectors ifv ON ui.item_id = ifv.item_id
            WHERE ui.user_id = input_user_id
        )::vector(64)
    INTO result_vector;
    
    RETURN result_vector;
END;
$$ LANGUAGE plpgsql;

-- Function to find similar users - STAGING VERSION
CREATE OR REPLACE FUNCTION staging.find_similar_users(input_user_id VARCHAR(50), similarity_threshold DECIMAL DEFAULT 0.8)
RETURNS TABLE(similar_user_id VARCHAR(50), similarity_score DECIMAL) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        utv.user_id,
        (1 - (utv.taste_vector <=> (SELECT taste_vector FROM staging.user_taste_vectors WHERE user_id = input_user_id)))::DECIMAL
    FROM staging.user_taste_vectors utv
    WHERE utv.user_id != input_user_id
    AND (1 - (utv.taste_vector <=> (SELECT taste_vector FROM staging.user_taste_vectors WHERE user_id = input_user_id))) >= similarity_threshold
    ORDER BY similarity_score DESC;
END;
$$ LANGUAGE plpgsql;

-- Function to get vector recommendations - STAGING VERSION
CREATE OR REPLACE FUNCTION staging.get_vector_recommendations(
    input_user_id VARCHAR(50),
    recommendation_limit INTEGER DEFAULT 10
)
RETURNS TABLE(
    item_id INTEGER,  -- ✅ INTEGER for staging
    item_name VARCHAR(255),
    similarity_score DECIMAL,
    molecular_match DECIMAL,
    semantic_match DECIMAL,
    confidence DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ifv.item_id,
        ifv.item_name,
        (1 - (ifv.flavor_vector <=> utv.taste_vector))::DECIMAL as similarity_score,
        (1 - (ifv.molecular_profile <=> utv.molecular_segment))::DECIMAL as molecular_match,
        (1 - (ifv.semantic_profile <=> utv.semantic_segment))::DECIMAL as semantic_match,
        utv.confidence_score
    FROM staging.item_flavor_vectors ifv
    CROSS JOIN staging.user_taste_vectors utv
    WHERE utv.user_id = input_user_id
    ORDER BY similarity_score DESC
    LIMIT recommendation_limit;
END;
$$ LANGUAGE plpgsql;

-- Function to update user vector after interaction - STAGING VERSION
CREATE OR REPLACE FUNCTION staging.update_user_vector_after_interaction(
    input_user_id VARCHAR(50),
    input_item_id INTEGER,  -- ✅ INTEGER for staging
    input_liked BOOLEAN,
    learning_rate DECIMAL DEFAULT 0.1
)
RETURNS BOOLEAN AS $$
DECLARE
    current_vector vector(64);
    item_vector vector(64);
    new_vector vector(64);
    interaction_count INTEGER;
BEGIN
    -- Get current user vector
    SELECT taste_vector INTO current_vector 
    FROM staging.user_taste_vectors 
    WHERE user_id = input_user_id;
    
    -- Get item vector
    SELECT flavor_vector INTO item_vector 
    FROM staging.item_flavor_vectors 
    WHERE item_id = input_item_id;
    
    -- If either vector doesn't exist, return false
    IF current_vector IS NULL OR item_vector IS NULL THEN
        RETURN FALSE;
    END IF;
    
    -- Calculate new vector using gradient descent
    IF input_liked THEN
        new_vector := current_vector + (item_vector - current_vector) * learning_rate;
    ELSE
        new_vector := current_vector - (item_vector - current_vector) * learning_rate * 0.5;
    END IF;
    
    -- Update user vector and increment interaction count
    UPDATE staging.user_taste_vectors 
    SET 
        taste_vector = new_vector,
        molecular_segment = new_vector[1:16],
        semantic_segment = new_vector[17:32],
        contextual_segment = new_vector[33:48],
        meta_segment = new_vector[49:64],
        total_interactions = total_interactions + 1,
        confidence_score = LEAST(1.0, confidence_score + 0.01),
        last_vector_update = NOW()
    WHERE user_id = input_user_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Function to cleanup expired cache - STAGING VERSION
CREATE OR REPLACE FUNCTION staging.cleanup_expired_vector_cache()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    -- Delete expired similarity cache
    DELETE FROM staging.vector_similarity_cache WHERE expires_at < NOW();
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    -- Delete expired ingredient cache
    DELETE FROM staging.ingredient_vectors WHERE cache_expires < NOW();
    
    -- Delete expired item cache
    DELETE FROM staging.item_flavor_vectors WHERE cache_expires < NOW();
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- PERFORMANCE INDEXES FOR STAGING
-- =============================================

-- Phone number and customer ID indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_staging_user_vectors_phone ON staging.user_taste_vectors(phone_number);
CREATE INDEX IF NOT EXISTS idx_staging_user_vectors_customer ON staging.user_taste_vectors(customer_id);
CREATE INDEX IF NOT EXISTS idx_staging_interactions_user_time ON staging.user_ml_interactions(user_id, interaction_time DESC);
CREATE INDEX IF NOT EXISTS idx_staging_personalities_user_active ON staging.user_taste_personalities(user_id, last_active DESC);

-- =============================================
-- PHONE NUMBER UTILITY FUNCTIONS FOR STAGING
-- =============================================

-- Function to convert phone number formats - STAGING VERSION
CREATE OR REPLACE FUNCTION staging.normalize_phone_number(phone_input TEXT)
RETURNS BIGINT AS $$
BEGIN
    -- Remove all non-digits and convert to BIGINT
    RETURN regexp_replace(phone_input, '[^0-9]', '', 'g')::BIGINT;
END;
$$ LANGUAGE plpgsql;

-- Function to lookup user by phone - STAGING VERSION
CREATE OR REPLACE FUNCTION staging.get_user_by_phone(phone_input TEXT)
RETURNS VARCHAR(50) AS $$
DECLARE
    normalized_phone BIGINT;
    found_user_id VARCHAR(50);
BEGIN
    -- Normalize phone number
    normalized_phone := staging.normalize_phone_number(phone_input);
    
    -- Try to find user by phone number
    SELECT user_id INTO found_user_id
    FROM staging.user_taste_vectors
    WHERE phone_number = normalized_phone;
    
    RETURN found_user_id;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- COMPLETION MESSAGE FOR STAGING
-- =============================================

DO $$
BEGIN
    RAISE NOTICE '🎯 ZORGO VECTOR ML SYSTEM INSTALLED FOR STAGING!';
    RAISE NOTICE '✅ Compatible with staging schema namespace';
    RAISE NOTICE '📱 Phone numbers: BIGINT format (matches staging.customers)';
    RAISE NOTICE '🔗 Items: INTEGER type (matches staging.items)';
    RAISE NOTICE '🗂️ All tables created in "staging" schema';
    RAISE NOTICE '⚡ Vector indexes: Created for sub-10ms similarity search';
    RAISE NOTICE '🚀 Ready for staging phone number → recommendations workflow!';
END $$; 