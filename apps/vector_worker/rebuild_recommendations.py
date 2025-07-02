#!/usr/bin/env python
"""Generate 6 recommendations per (user, franchise) and cache in Redis.

Assumes item_vectors table has franchise_id column or we join item table.

Usage:
    python rebuild_recommendations.py DB_URL REDIS_URL
"""
import json, logging, sys, psycopg2, redis

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")

def fetch_pairs(cur):
    # fetch user vectors
    cur.execute("SELECT user_id, user_vector FROM staging.user_vectors")
    users = cur.fetchall()
    # fetch item vectors with franchise_id
    cur.execute("SELECT item_id, franchise_id, item_vector FROM staging.item_vectors")
    items = cur.fetchall()
    return users, items

import numpy as np
from typing import List, Tuple

def top_k(user_vec: np.ndarray, item_rows: List[Tuple[int, int, List[float]]], k=6):
    # compute cosine similarity quickly
    items = []
    for item_id, franchise_id, vec in item_rows:
        v = np.array(vec, dtype=float)
        sim = user_vec.dot(v) / (np.linalg.norm(user_vec) * np.linalg.norm(v) + 1e-9)
        items.append((franchise_id, sim, item_id))
    # group per franchise_id
    from collections import defaultdict
    best = defaultdict(list)
    for fid, sim, iid in items:
        best[fid].append((sim, iid))
    # sort each list and keep top k
    return {fid: [iid for _, iid in sorted(lst, reverse=True)[:k]]
            for fid, lst in best.items()}

def main(db_url: str, redis_url: str):
    r = redis.from_url(redis_url)
    with psycopg2.connect(db_url) as conn:
        with conn.cursor() as cur:
            users, items = fetch_pairs(cur)
            # convert item vectors to Python list for numpy conversion
            items = [(iid, fid, list(vec)) for iid, fid, vec in items]
            for user_id, user_vec in users:
                recs_by_franchise = top_k(np.array(user_vec, dtype=float), items, k=6)
                pipeline = r.pipeline()
                for fid, recs in recs_by_franchise.items():
                    key = f"rec:{fid}:{user_id}"
                    pipeline.set(key, json.dumps(recs), ex=86400)  # expire in 1 day
                pipeline.execute()
                logging.info("Cached %d franchise lists for user %s", len(recs_by_franchise), user_id)

if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: rebuild_recommendations.py DB_URL REDIS_URL")
        sys.exit(1)
    main(sys.argv[1], sys.argv[2]) 