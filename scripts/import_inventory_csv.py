import csv
import os
import sys
from decimal import Decimal, ROUND_HALF_UP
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
    Category,Product,Units Sold,Revenue,Units Used,Value of Used Units,Units On Hand, ...
Only the columns listed above are required; extra columns are ignored.
"""

# ------------------------------------------------------------
# Config helpers
# ------------------------------------------------------------

LOCATION_ID = 1
FRANCHISE_ID = 3

# --- Database connection parameters (edit to match your Supabase project) ---
PGHOST = "aws-0-us-east-1.pooler.supabase.com"  # <-- replace with your host
PGPORT = 5432
PGDATABASE = "postgres"
PGUSER = "postgres.dhnpoxorllfdobwftkyb"
PGPASSWORD = "TerminalTreason@25!"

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
        host=PGHOST,
        port=PGPORT,
        dbname=PGDATABASE,
        user=PGUSER,
        password=PGPASSWORD,
        sslmode="require",
    )
    conn.autocommit = False  # We will manage transactions explicitly
    return conn


def get_or_create_depletion_type(cur) -> int:
    """Return the id for the 'Depletion' entry; create if missing & fix sequence issues."""
    cur.execute("SELECT id FROM staging.component_types WHERE type_name = %s", ("Depletion",))
    row = cur.fetchone()
    if row:
        return row[0]

    # Ensure the sequence is in sync before insert
    cur.execute(
        "SELECT setval('staging.component_types_id_seq', COALESCE((SELECT MAX(id) FROM staging.component_types), 0))"
    )

    try:
        cur.execute(
            """INSERT INTO staging.component_types (type_name)
                   VALUES (%s) RETURNING id""",
            ("Depletion",),
        )
        return cur.fetchone()[0]
    except psycopg2.errors.UniqueViolation:
        # Another session inserted simultaneously or id duplicate; fetch existing id
        cur.rollback()
        cur.execute("SELECT id FROM staging.component_types WHERE type_name = %s", ("Depletion",))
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


def find_ingredient(cur, zorgo_ing_id: int) -> int | None:
    """Return ingredient.id if present for the franchise, else None"""
    cur.execute(
        "SELECT id FROM staging.ingredients WHERE zorgo_ingredient_id = %s AND franchise_id = %s",
        (zorgo_ing_id, FRANCHISE_ID),
    )
    row = cur.fetchone()
    return row[0] if row else None


def find_location_ingredient(
    cur,
    ingredient_id: int,
) -> int | None:
    cur.execute(
        """SELECT location_ingredient_id FROM staging.location_ingredients
           WHERE location_id = %s AND ingredient_id = %s""",
        (LOCATION_ID, ingredient_id),
    )
    res = cur.fetchone()
    return res[0] if res else None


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


def calc_price_per_unit_cents(units_sold: Decimal, revenue: Decimal) -> int:
    if units_sold == 0:
        return 0
    price = (revenue / units_sold).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return int(price * 100)


# ------------------------------------------------------------
# Main script logic
# ------------------------------------------------------------

def process_csv(csv_path: str):
    conn = get_db_conn()
    try:
        with conn, conn.cursor() as cur:
            depletion_type_id = get_or_create_depletion_type(cur)

            with open(csv_path, newline="", encoding="utf-8-sig") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    category = row.get("Category", "").strip()
                    product_name = row.get("Product", "").strip()

                    if should_skip_row(category, product_name):
                        continue

                    # Extract numeric columns using exact header names as seen in the report
                    units_sold = safe_decimal(row.get("Sold Units", "0"))
                    revenue = safe_decimal(row.get("Sold Revenue", "0"))
                    units_used = safe_decimal(row.get("Used Units", "0"))
                    value_used = safe_decimal(row.get("Used Value", "0"))

                    # Determine price-per-unit in cents
                    if units_sold > 0 and revenue > 0:
                        price_per_unit_cents = calc_price_per_unit_cents(units_sold, revenue)
                    elif units_used > 0 and value_used > 0:
                        price_per_unit_cents = calc_price_per_unit_cents(units_used, value_used)
                    else:
                        price_per_unit_cents = 0

                    # Skip rows with no usage and no stock impact
                    if units_used == 0 and units_sold == 0:
                        continue

                    # Ensure ingredient & location rows exist (no snapshot quantity yet)
                    zorgo_ing_id = get_or_create_zorgo_ingredient(cur, product_name)
                    ingredient_id = find_ingredient(cur, zorgo_ing_id)
                    if ingredient_id is None:
                        # No matching master ingredient; skip row
                        continue

                    location_ing_id = find_location_ingredient(cur, ingredient_id)
                    if location_ing_id is None:
                        # No location stock record; skip row
                        continue

                    # Update price per unit if provided
                    cur.execute(
                        "UPDATE staging.location_ingredients SET price_per_unit = %s WHERE location_ingredient_id = %s",
                        (price_per_unit_cents, location_ing_id),
                    )

                    # Use inventory_transaction helper so quantity is updated atomically
                    if units_used != 0:
                        notes = f"Weekly usage import {os.path.basename(csv_path)}"
                        cur.execute(
                            "SELECT staging.inventory_transaction(%s,%s,%s,%s,%s,%s)",
                            (
                                LOCATION_ID,
                                ingredient_id,
                                'ingredient',
                                -units_used,  # negative depletion
                                depletion_type_id,
                                notes,
                            ),
                        )

        print("Import completed successfully.")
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