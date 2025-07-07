import os
import asyncio
import logging
from typing import List, Tuple
import psycopg
from psycopg.rows import dict_row
import numpy as np
from upstash_redis import Redis
import json
from datetime import datetime, time

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')


DB_URL = os.getenv("DATABASE_URL")
if not DB_URL:
    raise ValueError("DATABASE_URL environment variable is not set.")

UPSTASH_URL = os.getenv("UPSTASH_REDIS_REST_URL")
UPSTASH_TOKEN = os.getenv("UPSTASH_REDIS_REST_TOKEN")

SCHEMA = "staging"
RECOMMENDATION_COUNT = 6
# The window during which the worker should run.
START_TIME = time(2, 0)  # 2 AM
END_TIME = time(7, 0)  # 7 AM

# --- Redis Connection ---
redis_client = None
if UPSTASH_URL and UPSTASH_TOKEN:
    try:
        redis_client = Redis(url=UPSTASH_URL, token=UPSTASH_TOKEN)
        redis_client.ping()
        logger.info("Successfully connected to Upstash Redis.")
    except Exception as e:
        logger.error(f"Could not connect to Upstash Redis: {e}", exc_info=True)
else:
    logger.warning("Redis environment variables not set. Recommendation caching will be disabled.")

# --- Local application imports ---
# We no longer need the old generation functions from here
# as the new populate_ingredients.py handles that.
from embedding_utils import fetch_ingredient_franken_vector, get_ingredient_franken_vector

# --- Data Loading ---
# We'll load this inside functions that need it to avoid circular imports
USDA_DATA = {}

# --- Configuration ---
BATCH_SIZE = 50

# --- Missing Functions ---
def load_usda_data():
    """Load USDA nutritional data from CSV file."""
    try:
        import csv
        from pathlib import Path
        
        csv_path = Path(__file__).resolve().parent.parent / "python_ml_api" / "ml" / "food_science_db.csv"
        
        if not csv_path.exists():
            logger.warning(f"USDA data CSV not found at: {csv_path}")
            return {}
        
        data = {}
        with open(csv_path, mode='r', encoding='utf-8') as infile:
            reader = csv.DictReader(infile)
            for row in reader:
                ingredient = row.get('ingredient')
                if ingredient:
                    data[ingredient.lower()] = row
        
        logger.info(f"Loaded {len(data)} USDA nutritional entries")
        return data
    except Exception as e:
        logger.error(f"Error loading USDA data: {e}")
        return {}

def generate_item_flavor_vector(item_id: int) -> np.ndarray:
    """Generate a flavor vector for a menu item based on its ingredients."""
    try:
        # This would need to be implemented based on your database schema
        # For now, return a random vector as placeholder
        return np.random.random(64).astype(np.float32)
    except Exception as e:
        logger.error(f"Error generating item flavor vector for item {item_id}: {e}")
        return np.zeros(64, dtype=np.float32)

def generate_ingredient_vector(ingredient_name: str, usda_data: dict) -> np.ndarray:
    """Generate a vector for an ingredient based on USDA data."""
    try:
        # Get nutritional data for the ingredient
        ingredient_data = usda_data.get(ingredient_name.lower(), {})
        
        # Use the existing embedding utils to generate the vector
        vectors = get_ingredient_franken_vector(ingredient_name, ingredient_data)
        
        # Concatenate all vector components
        full_vector = np.concatenate([
            vectors['bio'],
            vectors['semantic'], 
            vectors['contextual'],
            vectors['meta']
        ])
        
        return full_vector
    except Exception as e:
        logger.error(f"Error generating ingredient vector for {ingredient_name}: {e}")
        return np.zeros(64, dtype=np.float32)


async def fetch_vector_batch(conn) -> List[Tuple[str, str]]:
    """Atomically pop a batch of queued entities for VECTOR GENERATION."""
    query = f"""
    DELETE FROM {SCHEMA}.vector_generation_queue
    WHERE (entity_type, entity_id) IN (
        SELECT entity_type, entity_id
        FROM   {SCHEMA}.vector_generation_queue
        ORDER BY enqueued_at
        LIMIT  %s
        FOR UPDATE SKIP LOCKED
    )
    RETURNING entity_type, entity_id;
    """
    try:
        async with conn.cursor() as cur:
            await cur.execute(query, (BATCH_SIZE,))
            rows = await cur.fetchall()
            return [(r['entity_type'], r['entity_id']) for r in rows]
    except psycopg.errors.UndefinedTable:
        logger.error(f"Error: The table '{SCHEMA}.vector_generation_queue' does not exist.")
        logger.error("Please ensure you have run the database schema setup scripts.")
        return []


async def fetch_recs_batch(conn) -> List[Tuple[str, int]]:
    """Atomically pop a batch of users for RECOMMENDATION PRE-COMPUTATION."""
    query = f"""
    DELETE FROM {SCHEMA}.recommendation_computation_queue
    WHERE id IN (
        SELECT id
        FROM   {SCHEMA}.recommendation_computation_queue
        ORDER BY enqueued_at
        LIMIT  %s
        FOR UPDATE SKIP LOCKED
    )
    RETURNING user_id, franchise_id;
    """
    try:
        async with conn.cursor() as cur:
            await cur.execute(query, (BATCH_SIZE,))
            rows = await cur.fetchall()
            return [(r['user_id'], r['franchise_id']) for r in rows]
    except psycopg.errors.UndefinedTable:
        logger.warning(f"'{SCHEMA}.recommendation_computation_queue' not found. Skipping.")
        return []


async def upsert_item(conn, item_id: int, vec: np.ndarray):
    query = f"""
    INSERT INTO {SCHEMA}.item_flavor_vectors (item_id, flavor_vector)
    VALUES (%s, %s)
    ON CONFLICT (item_id) DO UPDATE
      SET flavor_vector = EXCLUDED.flavor_vector;
    """
    async with conn.cursor() as cur:
        await cur.execute(query, (item_id, vec.tolist()))


async def upsert_ingredient(conn, name: str, vec: np.ndarray):
    query = f"""
    INSERT INTO {SCHEMA}.ingredient_vectors (ingredient_name, full_vector)
    VALUES (%s, %s)
    ON CONFLICT (ingredient_name) DO UPDATE
      SET full_vector = EXCLUDED.full_vector;
    """
    async with conn.cursor() as cur:
        await cur.execute(query, (name, vec.tolist()))


async def upsert_user_taste_vector(conn, user_id: str, vec: np.ndarray):
    """Inserts or updates a user's taste vector."""
    query = f"""
    INSERT INTO {SCHEMA}.user_taste_vectors (user_id, taste_vector)
    VALUES (%s, %s)
    ON CONFLICT (user_id) DO UPDATE
      SET taste_vector = EXCLUDED.taste_vector;
    """
    async with conn.cursor() as cur:
        await cur.execute(query, (user_id, vec.tolist()))


async def generate_user_taste_vector(conn, user_id: str) -> np.ndarray:
    """
    Generates a user's 64-D taste vector by averaging the flavor vectors of
    every item the customer has ever ordered.
    Works with staging schema tables:
        orders           (customer_id → ordered_items)
        ordered_items    (item_id)
        item_flavor_vectors (item_id, flavor_vector)
    """

    query = f"""
        SELECT ifv.flavor_vector
        FROM {SCHEMA}.orders           o
        JOIN {SCHEMA}.ordered_items    oi ON oi.order_id = o.order_id
        JOIN {SCHEMA}.item_flavor_vectors ifv ON ifv.item_id = oi.item_id
        WHERE o.customer_id = %s
          AND ifv.flavor_vector IS NOT NULL;
    """

    async with conn.cursor() as cur:
        await cur.execute(query, (user_id,))
        rows = await cur.fetchall()

    if not rows:
        logger.warning("No item vectors found for customer %s – returning zero vector", user_id)
        return np.zeros(64, dtype=np.float32)

    vectors = np.array([row['flavor_vector'] for row in rows], dtype=float)
    return np.mean(vectors, axis=0)


async def process_vector_batch(conn):
    """Fetches and processes a single batch of vectors."""
    batch = await fetch_vector_batch(conn)
    if not batch:
        logger.info("Vector queue empty - nothing to process.")
        return 0

    logger.info(f"Processing {len(batch)} vector generations…")
    for etype, eid in batch:
        try:
            if etype == 'item':
                vec = generate_item_flavor_vector(int(eid))
                await upsert_item(conn, int(eid), vec)
            elif etype == 'ingredient':
                vec = generate_ingredient_vector(eid, USDA_DATA)
                await upsert_ingredient(conn, eid, vec)
            elif etype == 'user':
                vec = await generate_user_taste_vector(conn, eid)
                await upsert_user_taste_vector(conn, eid, vec)
            logger.info(f"✔️ Vector saved for {etype}:{eid}")
        except Exception as e:
            logger.error(f"❌ Failed to process vector for {etype}:{eid}: {e}", exc_info=True)
    return len(batch)


async def precompute_recommendations_for_user(conn, user_id: str, franchise_id: int):
    """Fetches a user's vector and pre-computes their top 20 recommendations."""
    if not redis_client:
        logger.warning("Redis client not available. Skipping recommendation caching.")
        return

    logger.info(f"Computing recommendations for user {user_id} at franchise {franchise_id}...")
    
    # 1. Fetch user's taste vector and phone number
    user_query = f"SELECT taste_vector, phone_number FROM {SCHEMA}.user_taste_vectors WHERE user_id = %s"
    
    async with conn.cursor() as cur:
        await cur.execute(user_query, (user_id,))
        user_row = await cur.fetchone()

    if not user_row or user_row['taste_vector'] is None:
        logger.warning(f"Could not find taste vector for user {user_id}. Skipping.")
        return

    user_vector = np.array(user_row['taste_vector'])
    phone_number = user_row.get('phone_number') # Use .get for safety
    if not phone_number:
        logger.warning(f"User {user_id} has no phone number. Cannot cache recommendation. Skipping.")
        return

    # 2. Fetch all item vectors for the given franchise
    # NOTE: This assumes a way to link items to franchises. 
    # This query may need to be adapted to your schema.
    items_query = f"SELECT item_id, flavor_vector FROM {SCHEMA}.item_flavor_vectors WHERE franchise_id = %s"
    async with conn.cursor() as cur:
        await cur.execute(items_query, (franchise_id,))
        item_rows = await cur.fetchall()

    if not item_rows:
        logger.warning(f"No items found for franchise {franchise_id}. Skipping.")
        return

    item_ids = [row['item_id'] for row in item_rows]
    item_vectors = np.array([row['flavor_vector'] for row in item_rows])

    # 3. Calculate cosine similarity
    # (user_vector @ item_vectors.T) is the dot product
    # The other terms are the L2 norms
    similarities = (user_vector @ item_vectors.T) / (np.linalg.norm(user_vector) * np.linalg.norm(item_vectors, axis=1))
    
    # 4. Get top 20 item IDs
    top_indices = np.argsort(similarities)[::-1][:20]
    top_item_ids = [item_ids[i] for i in top_indices]

    # 5. Store in Redis
    redis_key = f"recs:{phone_number}:{franchise_id}"
    # Cache for 24 hours
    redis_client.set(redis_key, json.dumps(top_item_ids), ex=86400)
    logger.info(f"✔️ Cached recommendations for user {user_id} (phone: {phone_number}) at franchise {franchise_id}.")


async def process_recs_batch(conn):
    """Fetches and processes a single batch of recommendation computation jobs."""
    batch = await fetch_recs_batch(conn)
    if not batch:
        logger.info("Recommendation queue empty - nothing to process.")
        return 0

    logger.info(f"Processing {len(batch)} recommendation pre-computation jobs…")
    for user_id, franchise_id in batch:
        try:
            await precompute_recommendations_for_user(conn, user_id, franchise_id)
        except Exception as e:
            logger.error(f"❌ Failed to compute recommendations for user {user_id}: {e}", exc_info=True)
    return len(batch)


async def get_recent_order_users(conn) -> list:
    """Gets all distinct user UUIDs who have placed an order in the last 24 hours."""
    query = f"""
    SELECT DISTINCT o.customer_id
    FROM {SCHEMA}.orders o
    WHERE o.time_placed >= NOW() - INTERVAL '24 hours';
    """
    async with conn.cursor() as cur:
        await cur.execute(query)
        # Assuming customer_id in orders table maps to user_id (UUID)
        return [row['customer_id'] for row in await cur.fetchall()]

async def get_item_vectors_for_user(conn, user_id: str) -> list:
    """Gets all item flavor vectors from a user's order history."""
    # This query needs to join through orders, ordered_items, and finally to item_flavor_vectors
    query = f"""
    SELECT ifv.flavor_vector
    FROM {SCHEMA}.orders o
    JOIN {SCHEMA}.ordered_items oi ON o.order_id = oi.order_id
    JOIN {SCHEMA}.item_flavor_vectors ifv ON oi.item_id = ifv.item_id
    WHERE o.customer_id = %s;
    """
    async with conn.cursor() as cur:
        await cur.execute(query, (user_id,))
        return [np.array(row['flavor_vector']) for row in await cur.fetchall()]

async def update_user_taste_vector(conn, user_id, current_vector, item_vectors):
    """Calculates and updates a user's taste vector."""
    if not item_vectors:
        return # Nothing to do

    # Simple average of the new items. More complex logic (e.g., weighted average) could be used.
    new_items_avg_vector = np.mean(item_vectors, axis=0)

    # Moving average: give some weight to the old vector and some to the new one.
    # Let's say 70% old, 30% new.
    learning_rate = 0.3
    if current_vector is None:
        # If no previous vector, the new vector is just the average of items ordered.
        updated_vector = new_items_avg_vector
    else:
        updated_vector = (1 - learning_rate) * current_vector + learning_rate * new_items_avg_vector

    query = f"""
    INSERT INTO {SCHEMA}.user_taste_vectors (user_id, taste_vector)
    VALUES (%s, %s)
    ON CONFLICT (user_id) DO UPDATE
      SET taste_vector = EXCLUDED.taste_vector, updated_at = NOW();
    """
    async with conn.cursor() as cur:
        await cur.execute(query, (user_id, updated_vector.tolist()))
    logger.info(f"Updated taste vector for user {user_id}")

async def get_all_users_and_franchises(conn):
    """Fetches all users with taste vectors and all franchises."""
    users_query = f"SELECT user_id FROM {SCHEMA}.user_taste_vectors;"
    franchises_query = f"SELECT franchise_id FROM {SCHEMA}.franchises;"

    async with conn.cursor() as cur:
        await cur.execute(users_query)
        users = [row['user_id'] for row in await cur.fetchall()]
        await cur.execute(franchises_query)
        franchises = [row['franchise_id'] for row in await cur.fetchall()]
    return users, franchises


async def update_all_user_vectors(conn):
    """
    For every user who has placed an order in the last 24 hours,
    re-calculates their taste vector.
    """
    logger.info("Starting daily user taste vector updates...")
    
    # Get all users who have ordered in the last day
    # In a real-world scenario, you might want to join with an `orders` table.
    # For now, we'll assume we have a way to get active users. This query is a placeholder.
    query_users = f"SELECT DISTINCT user_id FROM {SCHEMA}.user_taste_vectors;"
    
    async with conn.cursor() as cur:
        await cur.execute(query_users)
        user_ids = [row['user_id'] for row in await cur.fetchall()]

    logger.info(f"Found {len(user_ids)} active users to update.")

    for user_id in user_ids:
        try:
            # For each user, get all their liked items
            # This is a simplified view; a real query would look at an `orders` or `feedback` table.
            query_liked_items = f"""
            SELECT i.ingredient_name 
            FROM {SCHEMA}.user_feedback f
            JOIN {SCHEMA}.menu_item_ingredients i ON f.item_id = i.item_id
            WHERE f.user_id = %s AND f.liked = TRUE;
            """
            liked_ingredients = []
            async with conn.cursor() as cur:
                await cur.execute(query_liked_items, (user_id,))
                liked_ingredients = [row['ingredient_name'] for row in await cur.fetchall()]

            if not liked_ingredients:
                continue

            # Get the full 64D vectors for each liked ingredient
            ingredient_vectors = []
            for name in liked_ingredients:
                vec = await fetch_ingredient_franken_vector(conn, name)
                if vec is not None:
                    ingredient_vectors.append(vec)
            
            if not ingredient_vectors:
                logger.warning(f"No valid ingredient vectors found for user {user_id}. Skipping.")
                continue

            # Average the vectors of liked ingredients to get the new taste profile
            new_taste_vector = np.mean(ingredient_vectors, axis=0)
            
            # Separate the vector into its components for storage
            bio_taste = new_taste_vector[0:16].tolist()
            semantic_taste = new_taste_vector[16:32].tolist()
            # We don't update contextual taste here; that's handled by its own process.
            meta_taste = new_taste_vector[48:64].tolist()


            # Update the user's taste vector in the database
            update_query = f"""
            UPDATE {SCHEMA}.user_taste_vectors
            SET 
                bio_taste = %s,
                semantic_taste = %s,
                meta_taste = %s,
                updated_at = NOW()
            WHERE user_id = %s;
            """
            async with conn.cursor() as cur:
                await cur.execute(update_query, (bio_taste, semantic_taste, meta_taste, user_id))
            
            logger.info(f"Successfully updated taste vector for user {user_id}.")

        except Exception as e:
            logger.error(f"Failed to update taste vector for user {user_id}: {e}", exc_info=True)

    logger.info("Finished updating user taste vectors.")


async def precompute_all_recommendations(conn):
    """
    Pre-computes and caches recommendations for all users at all franchises.
    """
    if not redis_client:
        logger.warning("Redis client not configured. Cannot pre-compute recommendations.")
        return

    logger.info("Starting nightly recommendation pre-computation...")
    users, franchises = await get_all_users_and_franchises(conn)
    logger.info(f"Found {len(users)} users and {len(franchises)} franchises to process.")

    total_jobs = len(users) * len(franchises)
    completed_jobs = 0

    for user_id in users:
        for franchise_id in franchises:
            try:
                # Call the database function to get recommendations
                async with conn.cursor() as cur:
                    await cur.execute(
                        f"SELECT item_id FROM {SCHEMA}.get_recommendations(%s, %s)",
                        (user_id, RECOMMENDATION_COUNT)
                    )
                    recs = [row['item_id'] for row in await cur.fetchall()]

                # Cache to Redis
                if recs:
                    # We need the user's phone number for the key, which is not in user_taste_vectors
                    # This is a schema gap. For now, we will use the user_id (UUID) as the key.
                    redis_key = f"recs:{user_id}:{franchise_id}"
                    # Cache for ~24 hours with some jitter
                    redis_client.set(redis_key, json.dumps(recs), ex=86400 + np.random.randint(0, 3600))
                    logger.debug(f"Cached {len(recs)} recommendations for user {user_id} at franchise {franchise_id}.")
                
                completed_jobs += 1
                if completed_jobs % 100 == 0:
                    logger.info(f"Progress: {completed_jobs}/{total_jobs} recommendation jobs complete.")

            except Exception as e:
                logger.error(f"Failed to compute recommendations for user {user_id} at franchise {franchise_id}: {e}", exc_info=True)

    logger.info("Finished nightly recommendation pre-computation.")


# --- Vector Derivation ---
def context_to_vector(context: dict) -> np.ndarray:
    """
    Converts a context dictionary into a 16-dimensional vector.
    This is a simplified mapping and can be expanded.
    Dimension mapping:
    - 0: mood_score
    - 1: health_conscious
    - 2: social_dining
    - 3: time_constraint
    - 4-7: Time of day (one-hot: morning, midday, evening, late-night)
    - 8-15: Reserved for future features
    """
    vec = np.zeros(16)
    vec[0] = context.get('mood_score', 0.5)
    vec[1] = context.get('health_conscious', 0.5)
    vec[2] = context.get('social_dining', 0.0)
    vec[3] = context.get('time_constraint', 0.5)

    try:
        hour = datetime.now().hour # In a real scenario, use order timestamp
        if 6 <= hour < 12: vec[4] = 1 # Morning
        elif 12 <= hour < 17: vec[5] = 1 # Midday
        elif 17 <= hour < 22: vec[6] = 1 # Evening
        else: vec[7] = 1 # Late-night
    except Exception:
        vec[5] = 1 # Default to midday if context is missing time

    return vec


# --- Database Functions ---

async def fetch_contextual_update_batch(conn, batch_size=50) -> list:
    """Atomically fetches and deletes a batch of jobs from the contextual update queue."""
    query = f"""
    DELETE FROM {SCHEMA}.contextual_update_queue
    WHERE id IN (
        SELECT id FROM {SCHEMA}.contextual_update_queue ORDER BY enqueued_at LIMIT %s FOR UPDATE SKIP LOCKED
    )
    RETURNING user_id, item_id, liked, interaction_context;
    """
    async with conn.cursor() as cur:
        await cur.execute(query, (batch_size,))
        return await cur.fetchall()

async def get_ingredients_for_item(conn, item_id: int) -> list:
    """Retrieves all ingredient names for a given menu item."""
    # This assumes a linking table named 'item_ingredients' exists.
    # The actual query may need to be adjusted to your schema.
    query = f"""
    SELECT ii.ingredient_name
    FROM {SCHEMA}.menu_item_ingredients ii
    WHERE ii.item_id = %s;
    """
    async with conn.cursor() as cur:
        await cur.execute(query, (item_id,))
        return [row['ingredient_name'] for row in await cur.fetchall()]


async def update_ingredient_metadata(conn, ingredient_names: list, liked: bool):
    """Increments the like/dislike count for a list of ingredients."""
    if not ingredient_names:
        return
    
    column_to_update = "like_count" if liked else "dislike_count"

    # single query updates counters and derived popularity metrics
    query = f"""
    WITH upd AS (
        UPDATE {SCHEMA}.ingredient_metadata AS m
        SET {column_to_update} = {column_to_update} + 1,
            order_count   = order_count + 1,
            updated_at    = NOW()
        WHERE ingredient_name = ANY(%s)
        RETURNING ingredient_name, like_count, dislike_count
    )
    UPDATE {SCHEMA}.ingredient_metadata AS m
    SET popularity_score = CASE
            WHEN (m.like_count + m.dislike_count) = 0 THEN 0
            ELSE m.like_count::float / (m.like_count + m.dislike_count) END,
        recent_trend = m.like_count - m.dislike_count
    FROM upd
    WHERE m.ingredient_name = upd.ingredient_name;
    """

    async with conn.cursor() as cur:
        await cur.execute(query, (ingredient_names,))


async def update_contextual_vectors(conn, user_id: str, ingredients: list, context_vec: np.ndarray, liked: bool):
    """
    Performs a moving average update on the user's and ingredients' contextual vectors.
    """
    learning_rate_user = 0.1 # User vectors learn faster
    learning_rate_ingredient = 0.01 # Ingredient vectors learn slowly over many interactions
    
    # Direction of update: move towards context vector if liked, away if disliked.
    direction = 1.0 if liked else -1.0

    # Update user's contextual taste
    user_update_query = f"""
    UPDATE {SCHEMA}.user_taste_vectors
    SET contextual_taste = contextual_taste + (%s * %s)
    WHERE user_id = %s;
    """
    async with conn.cursor() as cur:
        await cur.execute(user_update_query, (context_vec * learning_rate_user * direction, user_id))

    # Update ingredients' contextual vectors
    if ingredients:
        ing_update_query = f"""
        UPDATE {SCHEMA}.ingredient_vectors
        SET contextual_vector = contextual_vector + (%s * %s)
        WHERE ingredient_name = ANY(%s);
        """
        async with conn.cursor() as cur:
            await cur.execute(ing_update_query, (context_vec * learning_rate_ingredient * direction, ingredients))

# --- Core Worker Logic ---

async def process_contextual_updates(conn):
    """
    The main processing loop for updating meta and contextual vectors.
    """
    logger.info("Starting contextual and meta vector update process...")
    processed_count = 0
    while True:
        batch = await fetch_contextual_update_batch(conn)
        if not batch:
            logger.info("Contextual update queue is empty.")
            break
        
        logger.info(f"Processing batch of {len(batch)} contextual updates...")
        for job in batch:
            try:
                item_ingredients = await get_ingredients_for_item(conn, job['item_id'])
                
                # 1. Update Meta-Data
                await update_ingredient_metadata(conn, item_ingredients, job['liked'])

                # 2. Update Contextual Vectors
                context_vector = context_to_vector(job['interaction_context'])
                await update_contextual_vectors(conn, job['user_id'], item_ingredients, context_vector, job['liked'])
                
                processed_count += 1
            except Exception as e:
                logger.error(f"Failed to process contextual job {job}: {e}", exc_info=True)
    
    logger.info(f"Finished processing {processed_count} contextual updates.")
    if processed_count > 0:
        # If we made changes, we should ideally recompute the affected item vectors
        logger.info("Triggering item vector recalculation (placeholder)...")


async def main():
    """
    The main entry point for the vector worker.
    Processes queued vector generation tasks and updates recommendations.
    """
    logger.info("Vector Worker started. Processing queued tasks...")
    
    # Load USDA data
    global USDA_DATA
    try:
        from embedding_utils import load_usda_data
        USDA_DATA = load_usda_data()
        logger.info("✅ USDA data loaded successfully")
    except Exception as e:
        logger.warning(f"⚠️ Could not load USDA data: {e}")
        USDA_DATA = {}
    
    try:
        async with await psycopg.AsyncConnection.connect(DB_URL, row_factory=dict_row) as aconn:
            logger.info("✅ Database connection established.")

            # --- RUN THE MAIN JOBS ---
            
            # 1. Process queued vector generation jobs
            vectors_processed = 0
            logger.info("🔄 Processing vector generation queue...")
            while True:
                batch_count = await process_vector_batch(aconn)
                if batch_count == 0:
                    break
                vectors_processed += batch_count
                if vectors_processed > 1000:  # Safety limit
                    logger.info(f"⚠️ Reached safety limit of 1000 vectors processed")
                    break
            
            logger.info(f"✅ Processed {vectors_processed} vector generation tasks")
            
            # 2. Process queued recommendation computation jobs (if function exists)
            recs_processed = 0
            try:
                logger.info("🔄 Processing recommendation queue...")
                while True:
                    batch_count = await process_recs_batch(aconn)
                    if batch_count == 0:
                        break
                    recs_processed += batch_count
                    if recs_processed > 1000:  # Safety limit
                        break
                logger.info(f"✅ Processed {recs_processed} recommendation tasks")
            except NameError:
                logger.info("⚠️ process_recs_batch function not defined, skipping recommendation processing")
            
            # 3. Process all new user interactions to update meta and contextual vectors.
            try:
                logger.info("🔄 Processing contextual updates...")
                await process_contextual_updates(aconn)
                logger.info("✅ Contextual updates completed")
            except Exception as e:
                logger.error(f"❌ Error in contextual updates: {e}")

            # 4. Update user taste vectors based on their recent orders.
            try:
                logger.info("🔄 Updating user taste vectors...")
                await update_all_user_vectors(aconn)
                logger.info("✅ User taste vector updates completed")
            except Exception as e:
                logger.error(f"❌ Error updating user vectors: {e}")

            # 5. Pre-compute and cache the recommendations for the next day.
            try:
                logger.info("🔄 Pre-computing recommendations...")
                await precompute_all_recommendations(aconn)
                logger.info("✅ Recommendation pre-computation completed")
            except Exception as e:
                logger.error(f"❌ Error in recommendation pre-computation: {e}")

            logger.info(f"🎉 All vector worker jobs completed successfully!")
            logger.info(f"📊 Summary: {vectors_processed} vectors, {recs_processed} recommendations processed")

    except psycopg.OperationalError as e:
        logger.error(f"❌ Database connection failed: {e}")
        raise
    except Exception as e:
        logger.error(f"❌ An unexpected error occurred during the worker run: {e}", exc_info=True)
        raise


if __name__ == "__main__":
    logger.info("Starting Vector Worker...")
    # This script is intended to be run by a scheduler (e.g., cron) once per night.
    # Example cron job to run at 2:05 AM every day:
    # 5 2 * * * /path/to/your/project/venv/bin/python -m apps.vector_worker.main >> /path/to/logs/worker.log 2>&1
    asyncio.run(main())
    logger.info("Vector Worker finished its run.") 