import os
import psycopg2
from psycopg2.extras import RealDictCursor

# Database connection parameters
PGHOST = os.getenv("PGHOST", "localhost")
PGPORT = int(os.getenv("PGPORT", 5432))
PGDATABASE = os.getenv("PGDATABASE", "postgres")
PGUSER = os.getenv("PGUSER", "postgres")
PGPASSWORD = os.getenv("PGPASSWORD", "")

LOCATION_ID = 1
FRANCHISE_ID = 3

def get_db_conn():
    return psycopg2.connect(
        host=PGHOST,
        port=PGPORT,
        dbname=PGDATABASE,
        user=PGUSER,
        password=PGPASSWORD,
        sslmode="prefer" if PGHOST == "localhost" else "require",
    )

def test_relationships():
    conn = get_db_conn()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            # Test 1: Check if location and franchise exist
            print("=== Testing Franchise and Location ===")
            cur.execute("SELECT * FROM staging.franchises WHERE franchise_id = %s", (FRANCHISE_ID,))
            franchise = cur.fetchone()
            print(f"Franchise {FRANCHISE_ID}: {franchise}")
            
            cur.execute("SELECT * FROM staging.locations WHERE location_id = %s", (LOCATION_ID,))
            location = cur.fetchone()
            print(f"Location {LOCATION_ID}: {location}")
            
            # Test 2: Check location_ingredients foreign key constraint
            print("\n=== Testing location_ingredients FK ===")
            cur.execute("""
                SELECT 
                    tc.constraint_name,
                    tc.table_name,
                    kcu.column_name,
                    ccu.table_name AS foreign_table_name,
                    ccu.column_name AS foreign_column_name
                FROM information_schema.table_constraints AS tc
                JOIN information_schema.key_column_usage AS kcu
                    ON tc.constraint_name = kcu.constraint_name
                    AND tc.table_schema = kcu.table_schema
                JOIN information_schema.constraint_column_usage AS ccu
                    ON ccu.constraint_name = tc.constraint_name
                    AND ccu.table_schema = tc.table_schema
                WHERE tc.constraint_type = 'FOREIGN KEY'
                    AND tc.table_schema = 'staging'
                    AND tc.table_name = 'location_ingredients'
                    AND kcu.column_name = 'ingredient_id'
            """)
            fk_info = cur.fetchone()
            if fk_info:
                print(f"location_ingredients.ingredient_id -> {fk_info['foreign_table_name']}.{fk_info['foreign_column_name']}")
            else:
                print("WARNING: No foreign key found for location_ingredients.ingredient_id")
            
            # Test 3: Sample existing data
            print("\n=== Sample existing location_ingredients ===")
            cur.execute("""
                SELECT li.*, zi.name as ingredient_name 
                FROM staging.location_ingredients li
                JOIN staging.zorgo_ingredients zi ON li.ingredient_id = zi.id
                LIMIT 5
            """)
            for row in cur.fetchall():
                print(f"  Ingredient: {row['ingredient_name']} (ID: {row['ingredient_id']}), Qty: {row['current_quantity']}")
            
            # Test 4: Check inventory_transaction function
            print("\n=== Testing inventory_transaction function ===")
            cur.execute("""
                SELECT 
                    p.proname as function_name,
                    pg_get_function_identity_arguments(p.oid) as arguments
                FROM pg_proc p
                JOIN pg_namespace n ON p.pronamespace = n.oid
                WHERE n.nspname = 'staging' 
                AND p.proname = 'inventory_transaction'
            """)
            func_info = cur.fetchone()
            if func_info:
                print(f"Function signature: {func_info['function_name']}({func_info['arguments']})")
            else:
                print("WARNING: inventory_transaction function not found")
            
            # Test 5: Check transaction types
            print("\n=== Existing transaction types ===")
            cur.execute("SELECT * FROM staging.inventory_transaction_types ORDER BY transaction_id")
            for row in cur.fetchall():
                print(f"  {row['transaction_id']}: {row['name']}")
                
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        conn.close()

if __name__ == "__main__":
    test_relationships() 