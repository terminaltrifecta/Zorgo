-- Delivery fee is stored, not derived at read time: a later change to the franchise's
-- delivery_fee_cents must not retroactively alter what an old order was charged.
-- Cents, nullable; null means "not a delivery order" and reads as 0 everywhere.

alter table orders add column if not exists delivery_fee integer;
alter table charges add column if not exists delivery_fee integer;

comment on column orders.delivery_fee is
  'Delivery fee in cents, null for non-delivery orders. Included in orders.total.';
comment on column charges.delivery_fee is
  'Portion of this charge allocated to the delivery fee, in cents.';
