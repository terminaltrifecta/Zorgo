-- Adds catering-only flag to promotions.
-- When true, the promotion only applies to catering orders and uses the sigmoid
-- bulk discount curve (discount_value = max % off, min_purchase_quantity = fullDiscountAt).
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS is_catering_only boolean NOT NULL DEFAULT false;
