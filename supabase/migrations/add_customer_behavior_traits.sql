-- Personal Marketer: per-(franchise, customer) behavior traits cache.
--
-- Replaces the "aggregate at fanout time" approach with a trigger-maintained
-- table so strategy selection + send-time sampling read fixed-cost rows.
--
-- Maintained incrementally via AFTER INSERT/UPDATE triggers on public.orders.

create table if not exists public.customer_behavior_traits (
    franchise_id integer not null,
    customer_id integer not null,
    order_count integer not null default 0,
    last_order_at timestamptz,
    avg_order_value_cents integer not null default 0,
    avg_days_between_orders numeric(10, 2),
    past_order_timestamps timestamptz[] not null default array[]::timestamptz[],
    favorite_location_id integer,
    lunch_vs_dinner_bias text not null default 'unknown'
        check (lunch_vs_dinner_bias in ('lunch', 'dinner', 'mixed', 'unknown')),
    updated_at timestamptz not null default now(),
    primary key (franchise_id, customer_id)
);

create index if not exists customer_behavior_traits_last_order_idx
    on public.customer_behavior_traits (franchise_id, last_order_at desc);

-- ---------------------------------------------------------------
-- refresh_customer_behavior_traits
--   Recomputes a single (franchise, customer) row from the most recent
--   25 orders the customer has placed at any location in the franchise.
-- ---------------------------------------------------------------
create or replace function public.refresh_customer_behavior_traits(
    p_franchise_id integer,
    p_customer_id integer
)
returns void
language plpgsql
security definer
as $$
declare
    v_lookback constant integer := 25;
    v_order_count integer;
    v_last_order_at timestamptz;
    v_avg_value integer;
    v_avg_gap_days numeric(10, 2);
    v_timestamps timestamptz[];
    v_favorite_location integer;
    v_lunch integer;
    v_dinner integer;
    v_bias text;
begin
    with recent as (
        select
            o.order_id,
            o.location_id,
            o.subtotal,
            o.time_placed
        from public.orders o
        join public.locations l on l.location_id = o.location_id
        where o.customer_id = p_customer_id
          and l.franchise_id = p_franchise_id
          and o.time_placed is not null
        order by o.time_placed desc
        limit v_lookback
    ),
    stats as (
        select
            count(*)::int as order_count,
            max(time_placed) as last_order_at,
            coalesce(avg(subtotal), 0)::int as avg_value,
            array_agg(time_placed order by time_placed desc) as timestamps,
            count(*) filter (
                where extract(hour from time_placed) between 11 and 15
            )::int as lunch_count,
            count(*) filter (
                where extract(hour from time_placed) between 17 and 21
            )::int as dinner_count
        from recent
    ),
    gaps as (
        select
            avg(
                extract(epoch from (prev_t - time_placed)) / 86400.0
            )::numeric(10, 2) as avg_gap_days
        from (
            select
                time_placed,
                lag(time_placed) over (order by time_placed desc) as prev_t
            from recent
        ) g
        where prev_t is not null
    ),
    favorite as (
        select location_id
        from recent
        where location_id is not null
        group by location_id
        order by count(*) desc
        limit 1
    )
    select
        stats.order_count,
        stats.last_order_at,
        stats.avg_value,
        gaps.avg_gap_days,
        stats.timestamps,
        favorite.location_id,
        stats.lunch_count,
        stats.dinner_count
    into
        v_order_count,
        v_last_order_at,
        v_avg_value,
        v_avg_gap_days,
        v_timestamps,
        v_favorite_location,
        v_lunch,
        v_dinner
    from stats
    left join gaps on true
    left join favorite on true;

    if v_order_count is null or v_order_count = 0 then
        delete from public.customer_behavior_traits
         where franchise_id = p_franchise_id
           and customer_id = p_customer_id;
        return;
    end if;

    if (v_lunch + v_dinner) = 0 then
        v_bias := 'unknown';
    elsif v_lunch > v_dinner * 1.5 then
        v_bias := 'lunch';
    elsif v_dinner > v_lunch * 1.5 then
        v_bias := 'dinner';
    else
        v_bias := 'mixed';
    end if;

    insert into public.customer_behavior_traits (
        franchise_id, customer_id, order_count, last_order_at,
        avg_order_value_cents, avg_days_between_orders,
        past_order_timestamps, favorite_location_id,
        lunch_vs_dinner_bias, updated_at
    ) values (
        p_franchise_id, p_customer_id, v_order_count, v_last_order_at,
        v_avg_value, v_avg_gap_days,
        coalesce(v_timestamps, array[]::timestamptz[]),
        v_favorite_location, v_bias, now()
    )
    on conflict (franchise_id, customer_id) do update set
        order_count = excluded.order_count,
        last_order_at = excluded.last_order_at,
        avg_order_value_cents = excluded.avg_order_value_cents,
        avg_days_between_orders = excluded.avg_days_between_orders,
        past_order_timestamps = excluded.past_order_timestamps,
        favorite_location_id = excluded.favorite_location_id,
        lunch_vs_dinner_bias = excluded.lunch_vs_dinner_bias,
        updated_at = now();
end;
$$;

grant execute on function public.refresh_customer_behavior_traits(integer, integer)
    to service_role, authenticated;

-- ---------------------------------------------------------------
-- Trigger: refresh traits whenever a customer's orders change.
-- ---------------------------------------------------------------
create or replace function public.trg_refresh_customer_behavior_traits()
returns trigger
language plpgsql
security definer
as $$
declare
    v_franchise_id integer;
    v_customer_id integer;
begin
    v_customer_id := coalesce(new.customer_id, old.customer_id);
    if v_customer_id is null then
        return coalesce(new, old);
    end if;

    select l.franchise_id
      into v_franchise_id
      from public.locations l
     where l.location_id = coalesce(new.location_id, old.location_id);

    if v_franchise_id is null then
        return coalesce(new, old);
    end if;

    perform public.refresh_customer_behavior_traits(
        v_franchise_id, v_customer_id
    );
    return coalesce(new, old);
end;
$$;

drop trigger if exists orders_refresh_behavior_traits on public.orders;

create trigger orders_refresh_behavior_traits
    after insert or update of time_placed, subtotal, location_id, customer_id
    on public.orders
    for each row
    execute function public.trg_refresh_customer_behavior_traits();
