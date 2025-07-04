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
  SELECT umi.user_id, umi.item_id
  FROM   staging.user_ml_interactions AS umi
  WHERE  umi.liked = TRUE
),
agg AS (
  SELECT
    utv.customer_id    AS customer_id,
    AVG(iv.flavor_vector)::vector(64) AS taste_vec
  FROM liked l
  JOIN staging.user_taste_vectors utv ON utv.user_id = l.user_id
  JOIN staging.item_flavor_vectors  iv ON iv.item_id = l.item_id
  GROUP BY utv.customer_id
)
INSERT INTO staging.user_taste_vectors (customer_id, taste_vector, updated_at)
SELECT customer_id, taste_vec, NOW()
FROM   agg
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