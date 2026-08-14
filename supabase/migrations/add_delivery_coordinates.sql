-- Snapshot of where the order was actually delivered, captured at order time from the
-- Places selection. Deliberately stored on the order rather than referenced from a
-- customer address book: an order is a fulfilment record, so a customer later editing
-- or moving must not rewrite where a past order went.
-- Nullable — non-delivery orders and addresses typed without a Places match have none.

alter table orders add column if not exists delivery_lat double precision;
alter table orders add column if not exists delivery_lng double precision;

comment on column orders.delivery_lat is
  'Latitude of delivery_address, from the Places selection. Null when unresolved.';
comment on column orders.delivery_lng is
  'Longitude of delivery_address, from the Places selection. Null when unresolved.';
