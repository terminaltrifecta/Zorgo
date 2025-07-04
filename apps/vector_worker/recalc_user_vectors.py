#!/usr/bin/env python
"""Recalculate user vectors from liked items.

Usage:
    python recalc_user_vectors.py DB_URL
"""
import logging, sys, psycopg2

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")

REFRESH_SQL = """
WITH liked AS (
  SELECT user_id, item_id
  FROM   staging.user_item_interactions
  WHERE  direction = 'like'
)
INSERT INTO staging.user_taste_vectors (customer_id, taste_vector, updated_at)
SELECT l.user_id,
       AVG(iv.flavor_vector)::vector(64) AS taste_vec,
       NOW()
FROM   liked l
JOIN   staging.item_flavor_vectors iv USING (item_id)
GROUP  BY l.user_id
ON CONFLICT (customer_id) DO UPDATE
SET taste_vector = EXCLUDED.taste_vector,
    updated_at  = NOW();
"""

def main(db_url: str):
    with psycopg2.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute(REFRESH_SQL)
            logging.info("User vectors refreshed: %d", cur.rowcount)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: recalc_user_vectors.py DB_URL")
        sys.exit(1)
    main(sys.argv[1]) 