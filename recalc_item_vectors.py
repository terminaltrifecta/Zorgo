#!/usr/bin/env python
"""Recalculate 64-D item flavor vectors from their ingredient components.

Run this as part of the nightly batch job or ad-hoc:
    python recalc_item_vectors.py $DATABASE_URL
"""

import logging
import sys
import psycopg2

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")

# Build full 64-D vector on the fly from ingredient slices, store 4×16-D profiles
REFRESH_SQL = """
INSERT INTO staging.item_flavor_vectors (
        item_id,
        flavor_vector,
        bio_profile,
        semantic_profile,
        contextual_profile,
        meta_profile,
        updated_at)
SELECT ic.item_id,
       AVG(iv.bio_vector || iv.semantic_vector || iv.contextual_vector || iv.meta_vector)::vector(64)             AS flavor_vector,
       AVG(iv.bio_vector)::vector(16)        AS bio_profile,
       AVG(iv.semantic_vector)::vector(16)   AS semantic_profile,
       AVG(iv.contextual_vector)::vector(16) AS contextual_profile,
       AVG(iv.meta_vector)::vector(16)       AS meta_profile,
       NOW()
FROM   staging.item_components        AS ic
JOIN   staging.component_ingredients  AS ci USING (component_id)
JOIN   staging.ingredients            AS ing ON ing.id = ci.ingredient_id
JOIN   staging.ingredient_vectors     iv ON iv.ingredient_name::int = ing.zorgo_ingredient_id
GROUP  BY ic.item_id
ON CONFLICT (item_id) DO UPDATE
SET flavor_vector      = EXCLUDED.flavor_vector,
    bio_profile        = EXCLUDED.bio_profile,
    semantic_profile   = EXCLUDED.semantic_profile,
    contextual_profile = EXCLUDED.contextual_profile,
    meta_profile       = EXCLUDED.meta_profile,
    updated_at         = NOW();
"""

def main(db_url: str):
    """Execute the refresh statement."""
    with psycopg2.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute(REFRESH_SQL)
            logging.info("Item vectors refreshed: %d", cur.rowcount)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: recalc_item_vectors.py DATABASE_URL")
        sys.exit(1)
    main(sys.argv[1]) 