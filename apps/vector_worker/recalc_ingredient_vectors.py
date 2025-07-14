#!/usr/bin/env python
"""Recalculate meta_vector for ingredients based on latest metadata.

Run nightly before item & user vector refresh.

Usage:
    python recalc_ingredient_vectors.py $DB_URL
"""
import logging, sys, psycopg2
from datetime import datetime

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")

REFRESH_SQL = """
UPDATE staging.ingredient_vectors v
SET    meta_vector = public.calculate_meta_vector(m.likes_count, m.dislikes_count),
       updated_at  = NOW()
FROM   staging.ingredient_metadata m
WHERE  m.ingredient_name = v.ingredient_name
  AND  (m.updated_at > v.updated_at OR v.meta_vector IS NULL);
"""

def main(db_url: str):
    with psycopg2.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute(REFRESH_SQL)
            logging.info("Ingredients updated: %d", cur.rowcount)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: recalc_ingredient_vectors.py DB_URL")
        sys.exit(1)
    main(sys.argv[1]) 