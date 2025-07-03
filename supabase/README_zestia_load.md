# Zestia Staging-Data Load — Technical README

This document is **for developers/LLMs** who need full historical context about the `zestia.sql` load script living in the same directory.  It captures the design goals, the schema facts that mattered, every category/type/container decision, plus the errors we encountered and how each was fixed.

---
## 1. Objective

Populate the `staging` schema for franchise *Zestia Greek Street Food* (franchise_id = 3) and its single location *Warren* (location_id = 1) with:

1. Physical container catalogue (5 pans/buckets → `staging.containers`)
2. Reference lookup rows (container_types, component_types, item_statuses, categories)
3. Nine prep **components** (recipes + container links)
4. Menu **base_items**, one **variant** (Gyro → Americano), and two **combo** rows

The script must be idempotent: re-running should never raise duplicate-key or FK errors.

---
## 2. Schema Constraints that Drove the Script

| Table | Key columns / quirks |
|-------|----------------------|
| `staging.container_types` | `id` is identity, **type_name unique** |
| `staging.containers` | `(location_id, name)` is effectively unique for us; we insert explicit `id`s 1-5 |
| `staging.component_types` | Similar to container_types |
| `staging.item_statuses` | **No sequence!** We have to supply `status_id` manually |
| `staging.categories` | Required by `base_items.category_id`; originally missing so we insert rows |
| `staging.base_items` | `base_item_id` identity; FK to `categories` |
| `staging.items` | `item_id` identity; FK to `base_items` |
| `staging.create_component()` | 7-arg signature in new schema;
  handles container link + location stock |

---
## 3. Key Problems & Fixes

### 3.1 Missing/Incorrect Reference Rows
* **NULL component_type_id** → we now insert into `component_types` up-front.
* **FK to categories** → Added `staging.categories` rows instead of using `ingredient_categories`.

### 3.2 Duplicate Keys / Sequence Drift
* `container_types`, `component_types` already had rows → we **removed explicit IDs** and switched to `ON CONFLICT DO NOTHING` (later to `WHERE NOT EXISTS`) then aligned sequences only where identity columns still used.
* `base_items_pkey` & `items_pkey` duplicates → aligned sequences *before* any insertion, and replaced `ON CONFLICT` with `WHERE NOT EXISTS` for base_items.

### 3.3 ON CONFLICT Requires Unique Constraints (42P10)
Postgres complained because some tables lacked a matching UNIQUE. We replaced those `ON CONFLICT()` clauses with `ON CONFLICT DO NOTHING` or a `WHERE NOT EXISTS` pattern.

### 3.4 „Query returned more than one row” in PL/pgSQL
Selecting ids straight into variables failed once duplicates existed.  All look-ups were changed to
```
SELECT … INTO var FROM table WHERE … ORDER BY id LIMIT 1;
```

### 3.5 Undeclared Variables
`comp_dtom` initially missing → added declaration + fetch.

---
## 4. Script Structure Walk-through

1. **BEGIN;** — single transaction.
2. **Reference rows**
   * Insert container_types, component_types, item_statuses, categories.
   * Align sequences (`base_items_base_item_id_seq`, `items_item_id_seq`).
3. **Containers** — 1 INSERT … 5 rows with weight → grams.
4. **Helper function** `_get_ing(fr_id, name)` guarantees a legit `ingredient.id`.
5. **Components** — single DO-block creates all 9 components with proper container links.
6. **Menu Section**
   * Fetch category/status IDs with `LIMIT 1`.
   * Fetch five component IDs.
   * Use `staging.create_items` for Gyro + variant.
   * Insert remaining base_items via `WITH new_rows … WHERE NOT EXISTS`.
   * Add bundled_items (combos).
7. **COMMIT** — ready for `scripts/import_inventory_csv.py`.

---
## 5. How to Run

```bash
psql -d <your_db> -f supabase/zestia.sql
python scripts/import_inventory_csv.py \
       supabase/TheoreticalUsageReport_Grosse\ Pointe\ Michigan_2025-07-01T19_52.csv
```
*First command* loads all reference & menu data.  
*Second command* patches price_per_serving and seeds inventory stock from the usage report.

---
## 6. Remaining TODO / Nice-to-Haves

* Add UNIQUE `(location_id,name)` constraint to `containers` to guarantee idempotency.
* Decide how price_per_serving should be stored (CSV importer currently updates on-hand location rows only).
* Implement variant definitions for Bowl/Salad/Side items.
* Add Fountain Drink base item so combo rows reference a valid id.

---
## 7. Revision History (high-level)

| Version | Change |
|---------|--------|
| v0.1 | Initial monolithic script with hard-coded IDs |
| v0.2 | Switched to name-driven reference inserts; fixed NULL component_type |
| v0.3 | Removed ON CONFLICT column lists (42P10) |
| v0.4 | Sequence alignment moved pre-insert (duplicate-key fix) |
| v0.5 | `LIMIT 1` look-ups & missing comp_dtom variable |
| v0.6 | This README added for future maintainers |

---
**End of README** 