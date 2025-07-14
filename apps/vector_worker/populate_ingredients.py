import os
import sys
import csv
import json
import logging
import argparse
import psycopg2
from pathlib import Path
from embedding_utils import get_ingredient_franken_vector, load_word2vec_model

# --- Basic Setup ---
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# Assuming the CSV file is in the 'data' directory at the project root
CSV_PATH = Path(__file__).resolve().parent.parent / "python_ml_api" / "ml" / "food_science_db.csv"

def get_db_connection(db_url: str):
    """Establishes a connection to the PostgreSQL database."""
    if not db_url:
        raise ValueError("Database URL is required.")
    return psycopg2.connect(db_url)

def upsert_ingredient_metadata(cur, ingredient_name):
    """Inserts a new ingredient into the metadata table if it doesn't exist."""
    metadata_sql = """
    INSERT INTO staging.ingredient_metadata (ingredient_name)
    VALUES (%s)
    ON CONFLICT (ingredient_name) DO NOTHING;
    """
    cur.execute(metadata_sql, (ingredient_name,))

def upsert_ingredient_vector(cur, name, vectors):
    """Insert or update ingredient vector record.

    Expects keys: 'bio', 'semantic', 'meta', 'contextual'.
    """
    sql = """
    INSERT INTO staging.ingredient_vectors (ingredient_name, bio_vector, semantic_vector, meta_vector, contextual_vector)
    VALUES (%s, %s::vector, %s::vector, %s::vector, %s::vector)
    ON CONFLICT (ingredient_name) DO UPDATE SET
        bio_vector       = EXCLUDED.bio_vector,
        semantic_vector  = EXCLUDED.semantic_vector,
        meta_vector      = EXCLUDED.meta_vector,
        contextual_vector= EXCLUDED.contextual_vector,
        updated_at       = CURRENT_TIMESTAMP;
    """
    try:
        bio = vectors['bio'].tolist()
        semantic = vectors['semantic'].tolist()
        meta = vectors['meta'].tolist()
        contextual = vectors['contextual'].tolist()
        cur.execute(sql, (name, bio, semantic, meta, contextual))
    except Exception as e:
        logging.error(f"Error upserting vector for {name}: {e}")
        raise

def process_ingredients(conn):
    """
    Main loop to process all ingredients from the CSV, update metadata, and create vectors.
    """
    if not CSV_PATH.exists():
        logging.error(f"Nutritional data CSV not found at: {CSV_PATH}")
        return

    logging.info(f"Reading nutritional data from {CSV_PATH}...")
    
    with open(CSV_PATH, mode='r', encoding='utf-8') as infile:
        reader = csv.DictReader(infile)
        reader.fieldnames = [field.lower().strip() for field in reader.fieldnames]
        
        with conn.cursor() as cur:
            for i, row in enumerate(reader):
                ingredient_name = row.get('ingredient')
                if not ingredient_name:
                    continue

                logging.info(f"Processing ingredient {i+1}: {ingredient_name}")
                
                try:
                    # Step 1: Generate the full vector
                    vectors = get_ingredient_franken_vector(ingredient_name, row)
                    
                    # Step 2: Upsert the vector first to satisfy the foreign key constraint
                    upsert_ingredient_vector(cur, ingredient_name, vectors)
                    
                    # Step 3: Now, ensure ingredient exists in metadata table
                    upsert_ingredient_metadata(cur, ingredient_name)
                    
                    # Commit periodically to see progress
                    if (i + 1) % 100 == 0:
                        conn.commit()
                        logging.info(f"Committed batch of 100 ingredients.")

                except Exception as e:
                    logging.error(f"Failed to process {ingredient_name}: {e}")
                    conn.rollback() # Rollback on error for this ingredient

    conn.commit() # Final commit
    logging.info("Ingredient processing complete.")


def main(db_url: str):
    """Main function to control the seeding process."""
    load_word2vec_model() # Load the model once at the start
    
    conn = None
    try:
        conn = get_db_connection(db_url)
        logging.info("Database connection successful. Starting to process ingredients...")
        process_ingredients(conn)
    except Exception as e:
        logging.error(f"A critical error occurred: {e}", exc_info=True)
    finally:
        if conn:
            conn.close()
            logging.info("Database connection closed.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Populate ingredient vectors and metadata from a CSV file.")
    parser.add_argument("database_url", type=str, help="The full PostgreSQL connection URL.")
    args = parser.parse_args()
    
    main(args.database_url) 