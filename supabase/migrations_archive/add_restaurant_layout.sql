-- ===== location_tables =====

CREATE TABLE IF NOT EXISTS location_tables (
  location_id  integer      NOT NULL REFERENCES locations(location_id) ON DELETE CASCADE,
  table_number integer      NOT NULL,
  label        text,
  capacity     integer      NOT NULL,
  shape        text         NOT NULL CHECK (shape IN ('rect', 'round')),
  reservable   boolean      NOT NULL DEFAULT false,
  x            numeric      NOT NULL,
  y            numeric      NOT NULL,
  w            numeric      NOT NULL,
  h            numeric      NOT NULL,

  PRIMARY KEY (location_id, table_number)
);

-- Fast lookup of all tables for a given location (drives fetchTables / saveLayout)
CREATE INDEX IF NOT EXISTS idx_location_tables_location_id
  ON location_tables (location_id);

-- RLS
ALTER TABLE location_tables ENABLE ROW LEVEL SECURITY;

CREATE POLICY "location_tables: franchise owner read"
  ON location_tables FOR SELECT
  USING (
    is_franchise_owner(
      (SELECT franchise_id FROM locations WHERE location_id = location_tables.location_id)
    )
  );

CREATE POLICY "location_tables: franchise owner write"
  ON location_tables FOR ALL
  USING (
    is_franchise_owner(
      (SELECT franchise_id FROM locations WHERE location_id = location_tables.location_id)
    )
  );

-- ===== orders: add table_number =====

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS table_number integer;

-- Useful for filtering open dine-in orders by table (e.g. the table view on POS)
CREATE INDEX IF NOT EXISTS idx_orders_location_table
  ON orders (location_id, table_number)
  WHERE table_number IS NOT NULL;