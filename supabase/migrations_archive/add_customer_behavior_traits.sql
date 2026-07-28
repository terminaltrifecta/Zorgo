-- Personal Marketer: per-(franchise, customer) behavior traits cache.
--
-- This cache is maintained incrementally on order inserts. It stores only the
-- stable scalars strategies actually use plus a 168-bucket weekly histogram for
-- probabilistic send-time sampling.

create table if not exists public.customer_behavior_traits (
    franchise_id integer not null,
    customer_id integer not null,
    order_count integer not null default 0,
    last_order_at timestamptz,
    avg_order_value_cents numeric(12, 4) not null default 0,
    aov_m2 numeric(20, 4) not null default 0,
    order_hour_histogram integer[] not null default array_fill(0, array[168]),
    total_observations integer not null default 0,
    updated_at timestamptz not null default now(),
    primary key (franchise_id, customer_id)
);

create index if not exists customer_behavior_traits_last_order_idx
    on public.customer_behavior_traits (franchise_id, last_order_at desc);

create or replace function public.refresh_customer_behavior_traits(
    p_franchise_id integer,
    p_customer_id integer,
    p_subtotal_cents numeric,
    p_time_placed timestamptz
)
returns void
language plpgsql
security definer
as $$
declare
    v_existing public.customer_behavior_traits%rowtype;
    v_bucket integer;
    v_dow integer;
    v_hour integer;
    v_count integer;
    v_mean numeric(12, 4);
    v_m2 numeric(20, 4);
    v_delta numeric(20, 4);
    v_delta2 numeric(20, 4);
    v_hist integer[];
begin
    if p_customer_id is null or p_time_placed is null then
        return;
    end if;

    v_dow := extract(dow from p_time_placed)::integer;
    v_hour := extract(hour from p_time_placed)::integer;
    v_bucket := v_dow * 24 + v_hour + 1;

    select *
      into v_existing
      from public.customer_behavior_traits
     where franchise_id = p_franchise_id
       and customer_id = p_customer_id
     for update;

    if not found then
        v_hist := array_fill(0, array[168]);
        v_hist[v_bucket] := 1;

        insert into public.customer_behavior_traits (
            franchise_id,
            customer_id,
            order_count,
            last_order_at,
            avg_order_value_cents,
            aov_m2,
            order_hour_histogram,
            total_observations,
            updated_at
        ) values (
            p_franchise_id,
            p_customer_id,
            1,
            p_time_placed,
            coalesce(p_subtotal_cents, 0),
            0,
            v_hist,
            1,
            now()
        );
        return;
    end if;

    v_count := v_existing.order_count + 1;
    v_delta := coalesce(p_subtotal_cents, 0) - v_existing.avg_order_value_cents;
    v_mean := v_existing.avg_order_value_cents + (v_delta / v_count);
    v_delta2 := coalesce(p_subtotal_cents, 0) - v_mean;
    v_m2 := v_existing.aov_m2 + (v_delta * v_delta2);

    v_hist := coalesce(v_existing.order_hour_histogram, array_fill(0, array[168]));
    v_hist[v_bucket] := coalesce(v_hist[v_bucket], 0) + 1;

    update public.customer_behavior_traits
       set order_count = v_count,
           last_order_at = greatest(
               coalesce(v_existing.last_order_at, p_time_placed),
               p_time_placed
           ),
           avg_order_value_cents = v_mean,
           aov_m2 = v_m2,
           order_hour_histogram = v_hist,
           total_observations = v_existing.total_observations + 1,
           updated_at = now()
     where franchise_id = p_franchise_id
       and customer_id = p_customer_id;
end;
$$;

grant execute on function public.refresh_customer_behavior_traits(
    integer,
    integer,
    numeric,
    timestamptz
) to service_role, authenticated;

create or replace function public.trg_refresh_customer_behavior_traits()
returns trigger
language plpgsql
security definer
as $$
declare
    v_franchise_id integer;
begin
    if new.customer_id is null or new.time_placed is null then
        return new;
    end if;

    select l.franchise_id
      into v_franchise_id
      from public.locations l
     where l.location_id = new.location_id;

    if v_franchise_id is null then
        return new;
    end if;

    perform public.refresh_customer_behavior_traits(
        v_franchise_id,
        new.customer_id,
        coalesce(new.subtotal, 0),
        new.time_placed
    );

    return new;
end;
$$;

drop trigger if exists orders_refresh_behavior_traits on public.orders;

create trigger orders_refresh_behavior_traits
    after insert on public.orders
    for each row
    execute function public.trg_refresh_customer_behavior_traits();
