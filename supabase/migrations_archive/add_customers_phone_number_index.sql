-- Adds an index on customers.phone_number to speed up customer lookups
-- during order creation. Without this, every getOrCreateCustomerID() call
-- (including guest resolution) does a full table scan.
CREATE INDEX IF NOT EXISTS idx_customers_phone_number ON customers (phone_number);
