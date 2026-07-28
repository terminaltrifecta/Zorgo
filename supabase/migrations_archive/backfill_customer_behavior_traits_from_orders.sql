-- One-time backfill: populate customer_behavior_traits from all historical orders
-- by replaying public.refresh_customer_behavior_traits in time order (same logic as
-- the AFTER INSERT trigger on orders).
--
-- Run in Supabase SQL editor or via migration. This TRUNCATES the cache first so
-- re-running does not double-count. Skip the TRUNCATE if you have live rows you
-- must keep (in that case backfill only via a custom partial script).

truncate table public.customer_behavior_traits;

do $$
declare
  r record;
  processed bigint := 0;
begin
  for r in
    select
      o.customer_id,
      o.time_placed,
      coalesce(o.subtotal, 0) as subtotal_cents,
      l.franchise_id
    from public.orders o
    inner join public.locations l on l.location_id = o.location_id
    where o.customer_id is not null
      and o.time_placed is not null
    order by o.time_placed asc, o.order_id asc
  loop
    perform public.refresh_customer_behavior_traits(
      r.franchise_id,
      r.customer_id,
      r.subtotal_cents,
      r.time_placed
    );
    processed := processed + 1;
  end loop;

  raise notice 'customer_behavior_traits backfill: replayed % orders', processed;
end;
$$;
