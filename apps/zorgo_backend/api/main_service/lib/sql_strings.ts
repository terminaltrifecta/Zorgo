export const revenueOverTimeSQL = `
with params as (
  select
    $1::int[]        as location_ids,
    $2::int          as franchise_id,
    $3::timestamptz  as start_date,
    $4::timestamptz  as end_date,
    -- clamp bucket count so we don't return an excessive number of points
    greatest(1, least(2000, floor($5::numeric / 5)))::int as bucket_count
),
raw as (
  -- aggregate to order-level revenue so stats represent orders, not line items
  select
    o.order_id,
    o.time_placed,
    sum(
      oi.quantity * oi.price_at_order
      + coalesce(oisc.component_upcharges, 0)
      + coalesce(oisi.item_upcharges, 0)
    ) as order_revenue
  from orders o
  join order_items oi on oi.order_id = o.order_id
  left join (
    select 
      order_item_id,
      sum(quantity * upcharge_price) as component_upcharges
    from order_item_selected_components
    group by order_item_id
  ) oisc on oisc.order_item_id = oi.order_item_id
  left join (
    select 
      order_item_id,
      sum(quantity * upcharge_price) as item_upcharges
    from order_item_selected_items
    group by order_item_id
  ) oisi on oisi.order_item_id = oi.order_item_id
  join locations l on l.location_id = o.location_id
  join params p on true
  where
    (
      (
        coalesce(cardinality($1::int[]), 0) > 0
        and o.location_id = any($1)
      )
      or
      (
        coalesce(cardinality($1::int[]), 0) = 0
        and l.franchise_id = $2
      )
    )
    and o.time_placed >= p.start_date
    and o.time_placed <= p.end_date
  group by o.order_id, o.time_placed
),
-- compute stats over the *raw* values (not bucketed), as a JSON array
-- aligned to metric property indices:
--   index 0 -> revenue stats (cents)
--   index 1 -> time stats (epoch ms)
stats as (
  select
    jsonb_build_array(
      -- property index 0: revenue (per order)
      jsonb_build_object(
        'min',    min(order_revenue),
        'max',    max(order_revenue),
        'mean',   avg(order_revenue),
        'stdDev', stddev_pop(order_revenue),
        'median', percentile_cont(0.5) within group (order by order_revenue),
        'sum',    sum(order_revenue),
        'count',  count(*)
      ),
      -- property index 1: time (stored as epoch milliseconds)
      jsonb_build_object(
        'min',    extract(epoch from min(time_placed)) * 1000,
        'max',    extract(epoch from max(time_placed)) * 1000,
        'mean',   avg(extract(epoch from time_placed)) * 1000,
        'stdDev', stddev_pop(extract(epoch from time_placed)) * 1000,
        'median', percentile_cont(0.5)
                    within group (order by extract(epoch from time_placed)) * 1000,
        'sum',    null,
        'count',  count(*)
      )
    ) as raw_stats
  from raw
),
bucketed as (
  select
    -- compute a bucket index from 0..bucket_count-1 based on where the
    -- timestamp falls between start_date and end_date
    least(
      p.bucket_count - 1,
      floor(
        extract(epoch from (r.time_placed - p.start_date)) /
        nullif(extract(epoch from (p.end_date - p.start_date)) / p.bucket_count, 0)
      )::int
    ) as bucket_index,
    r.order_revenue,
    p.start_date,
    p.end_date,
    p.bucket_count
  from raw r
  join params p on true
)
select
  -- use the start of the bucket as the "time" for this datapoint
  (start_date + (bucket_index * (end_date - start_date) / bucket_count)) as time_placed,
  sum(order_revenue) as revenue,
  -- global stats over the raw data, repeated on every row as a JSONB array
  s.raw_stats
from bucketed b
cross join stats s
group by bucket_index, start_date, end_date, bucket_count, s.raw_stats
order by time_placed asc;
`;

export const topItemsSQL = `
select 
    i.name as item_name,
    sum(oi.quantity) as total_quantity,
    sum(oi.price_at_order * oi.quantity) as revenue
from order_items oi
join orders o on o.order_id = oi.order_id
join items i on i.item_id = oi.item_id
join locations l on l.location_id = o.location_id
where
    (
      (
        coalesce(cardinality($1::int[]), 0) > 0
        and o.location_id = any($1)
      )
      or
      (
        coalesce(cardinality($1::int[]), 0) = 0
        and l.franchise_id = $2
      )
    )
    and o.time_placed >= $3
    and o.time_placed <= $4
group by oi.item_id, i.name
order by total_quantity desc;

`;

export const mostAddedIngredientsSQL = `
select 
    c.name as component_name,
    sum(oisc.quantity) as total_quantity,
    sum(oisc.quantity * oisc.upcharge_price) as revenue
from order_item_selected_components oisc
join order_items oi on oi.order_item_id = oisc.order_item_id
join orders o on o.order_id = oi.order_id
join components c on c.id = oisc.component_id
join locations l on l.location_id = o.location_id
where
    (
      (
        coalesce(cardinality($1::int[]), 0) > 0
        and o.location_id = any($1)
      )
      or
      (
        coalesce(cardinality($1::int[]), 0) = 0
        and l.franchise_id = $2
      )
    )
    and o.time_placed >= $3
    and o.time_placed <= $4
group by oisc.component_id, c.name
order by total_quantity desc;
`;

export const mostRemovedIngredientsSQL = `
select 
    c.name as component_name,
    count(*) as times_removed
from order_item_components oic
join order_items oi on oi.order_item_id = oic.order_item_id
join orders o on o.order_id = oi.order_id
join components c on c.id = oic.component_id
join locations l on l.location_id = o.location_id
where
    oic.component_id is not null
    and oic.quantity_servings = 0
    and (
        (
            coalesce(cardinality($1::int[]), 0) > 0
            and o.location_id = any($1)
        )
        or
        (
            coalesce(cardinality($1::int[]), 0) = 0
            and l.franchise_id = $2
        )
    )
    and o.time_placed >= $3
    and o.time_placed <= $4
group by oic.component_id, c.name
order by times_removed desc;
`;

export const mostSoldIngredientsSQL = `
select 
    c.name as component_name,
    sum(oic.quantity_servings) as total_servings,
    count(*) as times_included
from order_item_components oic
join order_items oi on oi.order_item_id = oic.order_item_id
join orders o on o.order_id = oi.order_id
join components c on c.id = oic.component_id
join locations l on l.location_id = o.location_id
where
    oic.component_id is not null
    and (
        (
            coalesce(cardinality($1::int[]), 0) > 0
            and o.location_id = any($1)
        )
        or
        (
            coalesce(cardinality($1::int[]), 0) = 0
            and l.franchise_id = $2
        )
    )
    and o.time_placed >= $3
    and o.time_placed <= $4
group by oic.component_id, c.name
order by total_servings desc;
`;

export const topCustomersSQL = `
with params as (
  select
    $1::int[]       as location_ids,
    $2::int         as franchise_id,
    $3::timestamptz as start_date,
    $4::timestamptz as end_date
),
order_totals as (
  select
    o.order_id,
    o.customer_id,
    sum(
      oi.quantity * oi.price_at_order
      + coalesce(oisc.component_upcharges, 0)
      + coalesce(oisi.item_upcharges, 0)
    ) as order_revenue
  from orders o
  join order_items oi on oi.order_id = o.order_id
  left join (
    select 
      order_item_id,
      sum(quantity * upcharge_price) as component_upcharges
    from order_item_selected_components
    group by order_item_id
  ) oisc on oisc.order_item_id = oi.order_item_id
  left join (
    select 
      order_item_id,
      sum(quantity * upcharge_price) as item_upcharges
    from order_item_selected_items
    group by order_item_id
  ) oisi on oisi.order_item_id = oi.order_item_id
  join locations l on l.location_id = o.location_id
  join params p on true
  where
    (
      (
        coalesce(cardinality($1::int[]), 0) > 0
        and o.location_id = any($1)
      )
      or
      (
        coalesce(cardinality($1::int[]), 0) = 0
        and l.franchise_id = $2
      )
    )
    and o.time_placed >= p.start_date
    and o.time_placed <= p.end_date
  group by o.order_id, o.customer_id
)
select
  coalesce(nullif(trim(concat(c.first_name, ' ', c.last_name)), ''), c.email, 'Unknown') as customer_name,
  c.phone_number as phone_number,
  count(ot.order_id) as times_ordered,
  avg(ot.order_revenue) as average_order_value,
  sum(ot.order_revenue) as total_order_value
from order_totals ot
join customers c on c.customer_id = ot.customer_id
group by c.customer_id, customer_name, c.phone_number
order by times_ordered desc, total_order_value desc;
`;

export const averageOrderValueOverTimeSQL = `
with params as (
  select
    $1::int[]        as location_ids,
    $2::int          as franchise_id,
    $3::timestamptz  as start_date,
    $4::timestamptz  as end_date,
    greatest(1, least(2000, floor($5::numeric / 5)))::int as bucket_count
),
raw as (
  -- aggregate to order-level revenue
  select
    o.order_id,
    o.time_placed,
    sum(
      oi.quantity * oi.price_at_order
      + coalesce(oisc.component_upcharges, 0)
      + coalesce(oisi.item_upcharges, 0)
    ) as order_revenue
  from orders o
  join order_items oi on oi.order_id = o.order_id
  left join (
    select 
      order_item_id,
      sum(quantity * upcharge_price) as component_upcharges
    from order_item_selected_components
    group by order_item_id
  ) oisc on oisc.order_item_id = oi.order_item_id
  left join (
    select 
      order_item_id,
      sum(quantity * upcharge_price) as item_upcharges
    from order_item_selected_items
    group by order_item_id
  ) oisi on oisi.order_item_id = oi.order_item_id
  join locations l on l.location_id = o.location_id
  join params p on true
  where
    (
      (
        coalesce(cardinality($1::int[]), 0) > 0
        and o.location_id = any($1)
      )
      or
      (
        coalesce(cardinality($1::int[]), 0) = 0
        and l.franchise_id = $2
      )
    )
    and o.time_placed >= p.start_date
    and o.time_placed <= p.end_date
  group by o.order_id, o.time_placed
),
-- stats over raw order values
stats as (
  select
    jsonb_build_array(
      -- property index 0: average order value (per order)
      jsonb_build_object(
        'min',    min(order_revenue),
        'max',    max(order_revenue),
        'mean',   avg(order_revenue),
        'stdDev', stddev_pop(order_revenue),
        'median', percentile_cont(0.5) within group (order by order_revenue),
        'sum',    sum(order_revenue),
        'count',  count(*)
      ),
      -- property index 1: time (epoch ms)
      jsonb_build_object(
        'min',    extract(epoch from min(time_placed)) * 1000,
        'max',    extract(epoch from max(time_placed)) * 1000,
        'mean',   avg(extract(epoch from time_placed)) * 1000,
        'stdDev', stddev_pop(extract(epoch from time_placed)) * 1000,
        'median', percentile_cont(0.5)
                    within group (order by extract(epoch from time_placed)) * 1000,
        'sum',    null,
        'count',  count(*)
      )
    ) as raw_stats
  from raw
),
bucketed as (
  select
    least(
      p.bucket_count - 1,
      floor(
        extract(epoch from (r.time_placed - p.start_date)) /
        nullif(extract(epoch from (p.end_date - p.start_date)) / p.bucket_count, 0)
      )::int
    ) as bucket_index,
    r.order_revenue,
    p.start_date,
    p.end_date,
    p.bucket_count
  from raw r
  join params p on true
),
bucketed_agg as (
  select
    bucket_index,
    start_date,
    end_date,
    bucket_count,
    sum(order_revenue) as bucket_sum,
    count(*) as bucket_orders
  from bucketed
  group by bucket_index, start_date, end_date, bucket_count
),
running as (
  select
    bucket_index,
    start_date,
    end_date,
    bucket_count,
    sum(bucket_sum) over (order by bucket_index) as cumulative_sum,
    sum(bucket_orders) over (order by bucket_index) as cumulative_orders
  from bucketed_agg
)
select
  (start_date + (bucket_index * (end_date - start_date) / bucket_count)) as time_placed,
  cumulative_sum / nullif(cumulative_orders, 0) as average_order_value,
  s.raw_stats
from running r
cross join stats s
group by bucket_index, start_date, end_date, bucket_count, cumulative_sum, cumulative_orders, s.raw_stats
order by time_placed asc;
`;
