#!/usr/bin/env python
"""Recalculate 64-D item vectors from their ingredient components.

Usage:
    python recalc_item_vectors.py DB_URL
"""
import logging, sys, psycopg2

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")

# Build full 64-D ingredient vector on the fly then average
REFRESH_SQL = """
INSERT INTO staging.item_vectors (item_id, item_vector, updated_at)
SELECT ii.item_id,
       AVG(iv.bio_vector || iv.semantic_vector || iv.contextual_vector || iv.meta_vector)::vector(64) AS item_vec,
       NOW()
FROM   staging.item_ingredients ii
JOIN   staging.ingredient_vectors iv USING (ingredient_name)
GROUP  BY ii.item_id
ON CONFLICT (item_id) DO UPDATE
SET item_vector = EXCLUDED.item_vector,
    updated_at  = NOW();
"""

def main(db_url: str):
    with psycopg2.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute(REFRESH_SQL)
            logging.info("Item vectors refreshed: %d", cur.rowcount)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: recalc_item_vectors.py DB_URL")
        sys.exit(1)
    main(sys.argv[1]) 