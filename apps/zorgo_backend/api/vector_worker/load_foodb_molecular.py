#!/usr/bin/env python
"""Load FoodB molecular vectors and write them into staging.ingredient_vectors.molecular_vector

Usage:
    python load_foodb_molecular.py DB_URL path/to/foodb_vectors.csv

CSV format (header required):
    ingredient_name,v1,v2,...,v16
"""
import csv, sys, logging, psycopg2

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")

# Update molecular_vector and keep bio_vector consistent (10-D nutrition + 6-D molecular)
UPSERT_SQL = """
UPDATE staging.ingredient_vectors
SET    molecular_vector = %s::vector,
       bio_vector       = subvector(bio_vector, 1, 10) || subvector(%s::vector, 1, 6),
       updated_at       = NOW()
WHERE  ingredient_name = %s;
"""

def main(db_url: str, csv_path: str):
    conn = psycopg2.connect(db_url)
    cur  = conn.cursor()
    updated = skipped = 0

    with open(csv_path, newline='', encoding='utf-8') as fh:
        reader = csv.reader(fh)
        header = next(reader)
        if len(header) < 17 or header[0].lower() != 'ingredient_name':
            logging.error("Unexpected CSV header – expecting ingredient_name followed by 16 vector values")
            sys.exit(1)

        for line_no, row in enumerate(reader, start=2):
            name, *vec = row
            if len(vec) != 16:
                logging.warning("Line %d skipped: expected 16 vector values, got %d", line_no, len(vec))
                skipped += 1
                continue
            vec_lit = '[' + ','.join(vec) + ']'
            cur.execute(UPSERT_SQL, (vec_lit, vec_lit, name))
            if cur.rowcount:
                updated += 1
            else:
                skipped += 1

    conn.commit()
    cur.close(); conn.close()
    logging.info("Molecular vectors updated: %d | skipped (no ingredient match or bad row): %d", updated, skipped)

if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: load_foodb_molecular.py DB_URL foodb_vectors.csv")
        sys.exit(1)
    main(sys.argv[1], sys.argv[2]) 