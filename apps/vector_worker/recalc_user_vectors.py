#!/usr/bin/env python
"""Recalculate user vectors from liked items.

Usage:
    python recalc_user_vectors.py DB_URL
"""
import logging, sys, psycopg2

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")

REFRESH_SQL = """
WITH order_vectors AS (
    SELECT
        o.customer_id                                       AS customer_id,
        AVG(ifv.flavor_vector)::vector(64)                  AS taste_vec
    FROM   staging.orders            o
    JOIN   staging.ordered_items     oi ON oi.order_id = o.order_id
    JOIN   staging.item_flavor_vectors ifv ON ifv.item_id = oi.item_id
    GROUP  BY o.customer_id
)
INSERT INTO staging.user_taste_vectors (customer_id, taste_vector, updated_at)
SELECT customer_id, taste_vec, NOW()
FROM   order_vectors
WHERE  taste_vec IS NOT NULL
ON CONFLICT (customer_id) DO UPDATE
SET taste_vector = EXCLUDED.taste_vector,
    updated_at   = NOW();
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