/*
2025-07-01 19:00 UTC
Adds a generic 'Depletion' transaction-type placeholder that can be reused by
inventory and component stock adjustments.
*/

-- 1. Ensure the component_types table exists (it should) and then upsert the record
INSERT INTO staging.component_types (type_name)
SELECT 'Depletion'
WHERE NOT EXISTS (
    SELECT 1 FROM staging.component_types WHERE type_name = 'Depletion'
);

-- Optional safety: also make sure there is a "Stock Received" type for future use
INSERT INTO staging.component_types (type_name)
SELECT 'Stock Received'
WHERE NOT EXISTS (
    SELECT 1 FROM staging.component_types WHERE type_name = 'Stock Received'
); 