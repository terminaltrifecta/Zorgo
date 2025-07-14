# CSV Importer Changes

## Summary of Issues Fixed

The original `import_inventory_csv.py` script had several critical issues related to incorrect foreign key references and missing functionality. This document outlines the changes made.

## Key Issues and Fixes

### 1. Foreign Key Mismatch (Critical)
**Problem**: The script was using `ingredients.id` for `location_ingredients.ingredient_id`, but the foreign key actually references `zorgo_ingredients.id`.

**Fix**: Modified all functions to use `zorgo_ingredient_id` when working with `location_ingredients`:
- `find_location_ingredient()` → `find_or_create_location_ingredient()` now uses zorgo_ingredient_id
- `inventory_transaction()` call now passes zorgo_ingredient_id instead of ingredient_id

### 2. Wrong Transaction Type Table
**Problem**: Script was inserting into `component_types` table instead of `inventory_transaction_types` for depletion type.

**Fix**: Changed `get_or_create_depletion_type()` to use the correct table: `inventory_transaction_types`

### 3. Update vs Delete Strategy
**Problem**: Original script required manual deletion of rows before re-import.

**Fix**: Added "create if not exists" logic:
- `find_or_create_ingredient()` - Creates franchise ingredient if missing
- `find_or_create_location_ingredient()` - Creates location stock record if missing
- All functions now handle existing data gracefully

### 4. Environment Variables
**Problem**: Database credentials were hardcoded in the script.

**Fix**: All credentials now use environment variables with safe defaults:
```python
PGHOST = os.getenv("PGHOST", "localhost")
PGPORT = int(os.getenv("PGPORT", 5432))
PGDATABASE = os.getenv("PGDATABASE", "postgres")
PGUSER = os.getenv("PGUSER", "postgres")
PGPASSWORD = os.getenv("PGPASSWORD", "")
```

### 5. Price Information Storage
**Problem**: Script tried to store price information in `location_ingredients.price_per_unit` field, but this field doesn't exist in the schema.

**Fix**: Removed price storage logic. According to the schema, pricing information is stored in `supplier_order_items` table for supplier orders, not in `location_ingredients`. The CSV import focuses on usage tracking rather than pricing.

### 6. Better Error Handling and Logging
**Fix**: Added:
- Statistics tracking (processed, skipped, created)
- Column header debugging output
- Per-item processing feedback
- Better error messages with full stack traces

## Schema Understanding

The key relationships are:
```
zorgo_ingredients (global ingredient catalog)
    ↓
ingredients (franchise-specific ingredients)
    ↓
component_ingredients (recipe linkage)

zorgo_ingredients (global ingredient catalog)
    ↓
location_ingredients (location-specific stock)
```

Note: `location_ingredients.ingredient_id` → `zorgo_ingredients.id` (NOT `ingredients.id`)

**Important**: The `location_ingredients` table only contains quantity tracking fields. Pricing information is stored in `supplier_order_items` for supplier orders, not in the inventory tracking tables.

## Usage

Set environment variables:
```bash
export PGHOST=your-database-host
export PGPORT=5432
export PGDATABASE=postgres
export PGUSER=your-username
export PGPASSWORD=your-password
```

Run the importer:
```bash
python scripts/import_inventory_csv.py /path/to/TheoreticalUsageReport.csv
```

## Testing

Use the included test script to verify foreign key relationships:
```bash
python scripts/test_inventory_fk.py
```

This will verify:
- Franchise and location exist
- Foreign key constraints are correct
- Sample data can be queried
- Transaction types are available 