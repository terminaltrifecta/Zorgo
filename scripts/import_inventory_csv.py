import csv
import os
import sys
from decimal import Decimal
from typing import Dict, Any, Tuple

import psycopg2
from psycopg2.extras import RealDictCursor

"""
Usage
-----
$ python scripts/import_inventory_csv.py /path/to/TheoreticalUsageReport_....csv

Env variables expected:
    PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD
These are the same variables the Supabase local dev container exports.

CSV expectations:
    Category,Product,Report By,Sold Units,Sold Revenue,Used Units,Used Value,...
Only the columns listed above are required; extra columns are ignored.
"""

# ------------------------------------------------------------
# Config helpers
# ------------------------------------------------------------

LOCATION_ID = 1
FRANCHISE_ID = 3

# --- Database connection parameters (edit to match your Supabase project) ---
PGHOST = "aws-0-us-east-1.pooler.supabase.com"
PGPORT = "5432"
PGDATABASE = "postgres"
PGUSER = "postgres.dhnpoxorllfdobwftkyb"
PGPASSWORD = "ZorgoAnon321!"

EXCLUDED_CATEGORIES = {
    "Advertising",
}

SERVICE_KEYWORDS = {"service"}
CLEANING_MAINTENANCE_PREFIX = "Cleaning and Maintenance"

# ------------------------------------------------------------
# DB helpers
# ------------------------------------------------------------

def get_db_conn():
    conn = psycopg2.connect(
        host="aws-0-us-east-1.pooler.supabase.com",
        port="5432",
        dbname="postgres",
        user="postgres.dhnpoxorllfdobwftkyb",
        password="ZorgoAnon321!",
        sslmode="require",
    )
    conn.autocommit = False  # We will manage transactions explicitly
    return conn


def get_or_create_depletion_type(cur) -> int:
    """Return the id for the 'Depletion' entry in inventory_transaction_types; create if missing."""
    cur.execute("SELECT transaction_id FROM staging.inventory_transaction_types WHERE name = %s", ("Depletion",))
    row = cur.fetchone()
    if row:
        return row[0]

    # Insert new transaction type
    try:
        cur.execute(
            """INSERT INTO staging.inventory_transaction_types (name)
               VALUES (%s) RETURNING transaction_id""",
            ("Depletion",),
        )
        return cur.fetchone()[0]
    except psycopg2.errors.UniqueViolation:
        # Another session inserted simultaneously; fetch existing id
        cur.rollback()
        cur.execute("SELECT transaction_id FROM staging.inventory_transaction_types WHERE name = %s", ("Depletion",))
        return cur.fetchone()[0]


def get_or_create_zorgo_ingredient(cur, name: str) -> int:
    cur.execute("SELECT id FROM staging.zorgo_ingredients WHERE lower(name) = lower(%s)", (name,))
    res = cur.fetchone()
    if res:
        return res[0]

    # keep the sequence in sync
    cur.execute("SELECT setval('staging.zorgo_ingredients_id_seq', COALESCE((SELECT MAX(id) FROM staging.zorgo_ingredients), 0))")
    try:
        cur.execute("INSERT INTO staging.zorgo_ingredients (name) VALUES (%s) RETURNING id", (name,))
        return cur.fetchone()[0]
    except psycopg2.errors.UniqueViolation:
        cur.rollback()
        cur.execute("SELECT id FROM staging.zorgo_ingredients WHERE lower(name) = lower(%s)", (name,))
        return cur.fetchone()[0]


def find_or_create_ingredient(cur, zorgo_ing_id: int) -> int:
    """Return ingredient.id if present for the franchise, else create it"""
    cur.execute(
        "SELECT id FROM staging.ingredients WHERE zorgo_ingredient_id = %s AND franchise_id = %s",
        (zorgo_ing_id, FRANCHISE_ID),
    )
    row = cur.fetchone()
    if row:
        return row[0]
    
    # Create the ingredient
    cur.execute("SELECT setval('staging.ingredients_id_seq', COALESCE((SELECT MAX(id) FROM staging.ingredients), 0))")
    try:
        cur.execute(
            "INSERT INTO staging.ingredients (franchise_id, zorgo_ingredient_id, is_processed) VALUES (%s, %s, %s) RETURNING id",
            (FRANCHISE_ID, zorgo_ing_id, False),
        )
        return cur.fetchone()[0]
    except psycopg2.errors.UniqueViolation:
        cur.rollback()
        cur.execute(
            "SELECT id FROM staging.ingredients WHERE zorgo_ingredient_id = %s AND franchise_id = %s",
            (zorgo_ing_id, FRANCHISE_ID),
        )
        return cur.fetchone()[0]


def find_or_create_location_ingredient(
    cur,
    zorgo_ingredient_id: int,  # Changed from ingredient_id to zorgo_ingredient_id
) -> int:
    """Find or create location_ingredient record. Note: location_ingredients.ingredient_id -> zorgo_ingredients.id"""
    cur.execute(
        """SELECT location_ingredient_id FROM staging.location_ingredients
           WHERE location_id = %s AND ingredient_id = %s""",
        (LOCATION_ID, zorgo_ingredient_id),
    )
    res = cur.fetchone()
    if res:
        return res[0]
    
    # Create the location ingredient record
    cur.execute("SELECT setval('staging.location_ingredients_location_ingredient_id_seq', COALESCE((SELECT MAX(location_ingredient_id) FROM staging.location_ingredients), 0))")
    try:
        cur.execute(
            """INSERT INTO staging.location_ingredients 
               (location_id, ingredient_id, current_quantity, low_threshold) 
               VALUES (%s, %s, %s, %s) RETURNING location_ingredient_id""",
            (LOCATION_ID, zorgo_ingredient_id, 0, 0),
        )
        return cur.fetchone()[0]
    except psycopg2.errors.UniqueViolation:
        cur.rollback()
        cur.execute(
            """SELECT location_ingredient_id FROM staging.location_ingredients
               WHERE location_id = %s AND ingredient_id = %s""",
            (LOCATION_ID, zorgo_ingredient_id),
        )
        return cur.fetchone()[0]


# ------------------------------------------------------------
# CSV processing helpers
# ------------------------------------------------------------


def should_skip_row(category: str, product_name: str) -> bool:
    cat_lower = category.lower().strip()
    if category.strip() in EXCLUDED_CATEGORIES:
        return True
    if cat_lower.startswith(CLEANING_MAINTENANCE_PREFIX.lower()) and any(
        kw in product_name.lower() for kw in SERVICE_KEYWORDS
    ):
        return True
    return False


def safe_decimal(value: str) -> Decimal:
    try:
        return Decimal(value.replace(",", "").strip())
    except (ValueError):
        return Decimal(0)


# ------------------------------------------------------------
# Main script logic
# ------------------------------------------------------------

def process_csv(csv_path: str):
    conn = get_db_conn()
    stats = {"processed": 0, "skipped": 0, "created": 0}
    
    try:
        with conn, conn.cursor() as cur:
            depletion_type_id = get_or_create_depletion_type(cur)
            print(f"Using transaction type ID {depletion_type_id} for Depletion")

            with open(csv_path, newline="", encoding="utf-8-sig") as f:
                reader = csv.DictReader(f)
                
                # Print header columns for debugging
                if reader.fieldnames:
                    print(f"CSV columns found: {', '.join(reader.fieldnames)}")
                
                for row in reader:
                    category = row.get("Category", "").strip()
                    product_name = row.get("Product", "").strip()

                    if should_skip_row(category, product_name):
                        stats["skipped"] += 1
                        continue

                    # Extract numeric columns using exact header names from the CSV
                    units_sold = safe_decimal(row.get("Sold Units", "0"))
                    revenue = safe_decimal(row.get("Sold Revenue", "0"))
                    units_used = safe_decimal(row.get("Used Units", "0"))
                    value_used = safe_decimal(row.get("Used Value", "0"))

                    # Skip rows with no usage and no stock impact
                    if units_used == 0 and units_sold == 0:
                        stats["skipped"] += 1
                        continue

                    # Get or create zorgo ingredient
                    zorgo_ing_id = get_or_create_zorgo_ingredient(cur, product_name)
                    
                    # Get or create franchise ingredient (for component linkage)
                    ingredient_id = find_or_create_ingredient(cur, zorgo_ing_id)
                    
                    # Get or create location ingredient record
                    # IMPORTANT: location_ingredients.ingredient_id references zorgo_ingredients.id
                    location_ing_id = find_or_create_location_ingredient(cur, zorgo_ing_id)
                    stats["created"] += 1

                    # NOTE: Price information is not stored in location_ingredients table
                    # as the price_per_unit field doesn't exist in the schema.
                    # Pricing data would need to be stored in supplier_order_items if needed.

                    # Use inventory_transaction helper so quantity is updated atomically
                    # IMPORTANT: inventory_transaction expects zorgo_ingredient_id when type='ingredient'
                    if units_used != 0:
                        notes = f"Weekly usage import {os.path.basename(csv_path)}"
                        cur.execute(
                            "SELECT staging.inventory_transaction(%s,%s,%s,%s,%s,%s)",
                            (
                                LOCATION_ID,
                                zorgo_ing_id,  # Changed from ingredient_id to zorgo_ing_id
                                'ingredient',
                                -units_used,  # negative depletion
                                depletion_type_id,
                                notes,
                            ),
                        )
                        print(f"  Updated {product_name}: {units_used} units depleted")
                    
                    stats["processed"] += 1

        print(f"\nImport completed successfully!")
        print(f"Processed: {stats['processed']} rows")
        print(f"Skipped: {stats['skipped']} rows")
        print(f"Created: {stats['created']} location ingredient records")
        
    except Exception as e:
        print(f"Error during import: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python scripts/import_inventory_csv.py <csv_path>")
        sys.exit(1)

    csv_path_arg = sys.argv[1]
    if not os.path.exists(csv_path_arg):
        print(f"File not found: {csv_path_arg}")
        sys.exit(1)

    process_csv(csv_path_arg) 