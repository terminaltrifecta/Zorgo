ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS applied_promo_id integer REFERENCES promotions(id),
  ADD COLUMN IF NOT EXISTS discount_amount integer NOT NULL DEFAULT 0;
