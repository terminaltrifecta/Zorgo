-- Promote the order lifecycle correlation key out of payload into a first-class,
-- indexed column. Every lifecycle event (order.*, payment.*, device.order_received)
-- carries payload.orderId; this makes "everything for order X" an indexed lookup
-- and a queryable trace dimension alongside device_id / request_id / franchise_id.

alter table events add column order_id bigint;

create index events_order_id_idx on events (order_id) where order_id is not null;

-- Backfill history from the established payload convention.
update events
set order_id = (payload->>'orderId')::bigint
where payload ? 'orderId'
  and order_id is null;
