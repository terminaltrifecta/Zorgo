export const revenueOverTimeSQL = `
with params as (
  select $1::int[] as loc,$2::int as fid,$3::timestamptz as sd,$4::timestamptz as ed,
    (case
      -- Monthly timespan (28-31 days): use one bucket per day
      when extract(epoch from ($4::timestamptz - $3::timestamptz))/86400 between 28 and 31
      then ceil(extract(epoch from ($4::timestamptz - $3::timestamptz))/86400)::int
      -- Otherwise: use window-width-based bucket count
      else greatest(1,least(2000,floor($5::numeric/30)))::int
    end) as bc
),
locs as (
  select l.location_id,coalesce(l.force_close,false) as fc,
    l.sunday_open so,l.sunday_close sc,l.monday_open mo,l.monday_close mc,
    l.tuesday_open tuo,l.tuesday_close tuc,l.wednesday_open wo,l.wednesday_close wc,
    l.thursday_open tho,l.thursday_close thc,l.friday_open fo,l.friday_close frc,
    l.saturday_open sao,l.saturday_close sac,
    extract(timezone from coalesce(l.monday_open,l.monday_close,l.tuesday_open,l.tuesday_close,
      l.wednesday_open,l.wednesday_close,l.thursday_open,l.thursday_close,l.friday_open,
      l.friday_close,l.saturday_open,l.saturday_close,l.sunday_open,l.sunday_close,
      '00:00+00'::timetz)) as tz
  from locations l where
    (coalesce(cardinality($1::int[]),0)>0 and l.location_id=any($1)) or
    (coalesce(cardinality($1::int[]),0)=0 and l.franchise_id=$2)
),
raw as (
  select o.order_id,o.time_placed,
    sum(oi.quantity*oi.price_at_order+coalesce(oisc.cu,0)+coalesce(oisi.iu,0)) as rev
  from orders o
  join order_items oi on oi.order_id=o.order_id
  left join (select order_item_id,sum(quantity*upcharge_price) cu from order_item_selected_components group by 1) oisc on oisc.order_item_id=oi.order_item_id
  left join (select order_item_id,sum(quantity*upcharge_price) iu from order_item_selected_items group by 1) oisi on oisi.order_item_id=oi.order_item_id
  join locs sl on sl.location_id=o.location_id
  where o.time_placed>=$3 and o.time_placed<=$4
  group by o.order_id,o.time_placed
),
stats as (
  select jsonb_build_array(
    jsonb_build_object('min',min(rev),'max',max(rev),'mean',avg(rev),'stdDev',stddev_pop(rev),
      'median',percentile_cont(0.5) within group(order by rev),'sum',sum(rev),'count',count(*)),
    jsonb_build_object('min',extract(epoch from min(time_placed))*1000,'max',extract(epoch from max(time_placed))*1000,
      'mean',avg(extract(epoch from time_placed))*1000,'stdDev',stddev_pop(extract(epoch from time_placed))*1000,
      'median',percentile_cont(0.5) within group(order by extract(epoch from time_placed))*1000,'sum',null,'count',count(*))
  ) as raw_stats from raw
),
bagg as (
  select least(p.bc-1,floor(extract(epoch from(r.time_placed-p.sd))/nullif(extract(epoch from(p.ed-p.sd))/p.bc,0))::int) as bi,
    sum(r.rev) as revenue from raw r,params p group by 1
),
bser as (
  select gs.bi,(p.sd+(gs.bi*(p.ed-p.sd)/p.bc)) bs,(p.sd+((gs.bi+1)*(p.ed-p.sd)/p.bc)) be
  from params p,lateral generate_series(0,p.bc-1) gs(bi)
),
oflags as (
  select bs.bi,
    (ba.revenue is not null or exists(
      select 1 from locs sl,
        lateral(select (bs.bs at time zone'UTC')+(sl.tz*interval'1 second') ls,(bs.be at time zone'UTC')+(sl.tz*interval'1 second') le) li,
        lateral(select d::date ld from generate_series(date_trunc('day',li.ls),date_trunc('day',li.le-interval'1 microsecond'),interval'1 day') d) days,
        lateral(select
          (array[sl.so,sl.mo,sl.tuo,sl.wo,sl.tho,sl.fo,sl.sao])[extract(dow from days.ld)::int+1]::time ot,
          (array[sl.sc,sl.mc,sl.tuc,sl.wc,sl.thc,sl.frc,sl.sac])[extract(dow from days.ld)::int+1]::time ct) h,
        lateral(select (days.ld::timestamp+h.ot) os,
          case when h.ct>h.ot then days.ld::timestamp+h.ct else days.ld::timestamp+h.ct+interval'1 day' end oe) w
      where not sl.fc and h.ot is not null and h.ct is not null and w.os<li.le and w.oe>li.ls
    )) as io
  from bser bs left join bagg ba on ba.bi=bs.bi
)
select bs.bs as time_placed,case when of.io then coalesce(ba.revenue,0) else null end as revenue,s.raw_stats
from bser bs join oflags of on of.bi=bs.bi left join bagg ba on ba.bi=bs.bi cross join stats s
order by bs.bs;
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
  select $1::int[] as loc,$2::int as fid,$3::timestamptz as sd,$4::timestamptz as ed,
    bc.bc,least(bc.bc,greatest(3,floor($5::numeric/160))::int) as rw
  from (select (case
    -- Monthly timespan (28-31 days): use one bucket per day
    when extract(epoch from ($4::timestamptz - $3::timestamptz))/86400 between 28 and 31
    then ceil(extract(epoch from ($4::timestamptz - $3::timestamptz))/86400)::int
    -- Otherwise: use window-width-based bucket count
    else greatest(1,least(2000,floor($5::numeric/24)))::int
  end) as bc) bc
),
locs as (
  select l.location_id,coalesce(l.force_close,false) as fc,
    l.sunday_open so,l.sunday_close sc,l.monday_open mo,l.monday_close mc,
    l.tuesday_open tuo,l.tuesday_close tuc,l.wednesday_open wo,l.wednesday_close wc,
    l.thursday_open tho,l.thursday_close thc,l.friday_open fo,l.friday_close frc,
    l.saturday_open sao,l.saturday_close sac,
    extract(timezone from coalesce(l.monday_open,l.monday_close,l.tuesday_open,l.tuesday_close,
      l.wednesday_open,l.wednesday_close,l.thursday_open,l.thursday_close,l.friday_open,
      l.friday_close,l.saturday_open,l.saturday_close,l.sunday_open,l.sunday_close,
      '00:00+00'::timetz)) as tz
  from locations l where
    (coalesce(cardinality($1::int[]),0)>0 and l.location_id=any($1)) or
    (coalesce(cardinality($1::int[]),0)=0 and l.franchise_id=$2)
),
raw as (
  select o.order_id,o.time_placed,
    sum(oi.quantity*oi.price_at_order+coalesce(oisc.cu,0)+coalesce(oisi.iu,0)) as rev
  from orders o
  join order_items oi on oi.order_id=o.order_id
  left join (select order_item_id,sum(quantity*upcharge_price) cu from order_item_selected_components group by 1) oisc on oisc.order_item_id=oi.order_item_id
  left join (select order_item_id,sum(quantity*upcharge_price) iu from order_item_selected_items group by 1) oisi on oisi.order_item_id=oi.order_item_id
  join locs sl on sl.location_id=o.location_id
  where o.time_placed>=$3 and o.time_placed<=$4
  group by o.order_id,o.time_placed
),
stats as (
  select jsonb_build_array(
    jsonb_build_object('min',min(rev),'max',max(rev),'mean',avg(rev),'stdDev',stddev_pop(rev),
      'median',percentile_cont(0.5) within group(order by rev),'sum',sum(rev),'count',count(*)),
    jsonb_build_object('min',extract(epoch from min(time_placed))*1000,'max',extract(epoch from max(time_placed))*1000,
      'mean',avg(extract(epoch from time_placed))*1000,'stdDev',stddev_pop(extract(epoch from time_placed))*1000,
      'median',percentile_cont(0.5) within group(order by extract(epoch from time_placed))*1000,'sum',null,'count',count(*))
  ) as raw_stats from raw
),
bagg as (
  select least(p.bc-1,floor(extract(epoch from(r.time_placed-p.sd))/nullif(extract(epoch from(p.ed-p.sd))/p.bc,0))::int) as bi,
    sum(r.rev) as bsum,count(*) as bord from raw r,params p group by 1
),
bser as (
  select gs.bi,(p.sd+(gs.bi*(p.ed-p.sd)/p.bc)) bs,(p.sd+((gs.bi+1)*(p.ed-p.sd)/p.bc)) be
  from params p,lateral generate_series(0,p.bc-1) gs(bi)
),
oflags as (
  select bs.bi,
    (ba.bord is not null and ba.bord>0 or exists(
      select 1 from locs sl,
        lateral(select (bs.bs at time zone'UTC')+(sl.tz*interval'1 second') ls,(bs.be at time zone'UTC')+(sl.tz*interval'1 second') le) li,
        lateral(select d::date ld from generate_series(date_trunc('day',li.ls),date_trunc('day',li.le-interval'1 microsecond'),interval'1 day') d) days,
        lateral(select
          (array[sl.so,sl.mo,sl.tuo,sl.wo,sl.tho,sl.fo,sl.sao])[extract(dow from days.ld)::int+1]::time ot,
          (array[sl.sc,sl.mc,sl.tuc,sl.wc,sl.thc,sl.frc,sl.sac])[extract(dow from days.ld)::int+1]::time ct) h,
        lateral(select (days.ld::timestamp+h.ot) os,
          case when h.ct>h.ot then days.ld::timestamp+h.ct else days.ld::timestamp+h.ct+interval'1 day' end oe) w
      where not sl.fc and h.ot is not null and h.ct is not null and w.os<li.le and w.oe>li.ls
    )) as io
  from bser bs left join bagg ba on ba.bi=bs.bi
),
oser as (
  select bs.bi,bs.bs tp,row_number() over(order by bs.bs) rn
  from bser bs join oflags of on of.bi=bs.bi where of.io
),
ser as (
  select os.bi,os.tp,coalesce(ba.bsum,0) bsum,coalesce(ba.bord,0) bord,os.rn
  from oser os left join bagg ba on ba.bi=os.bi
),
roll as (
  select s1.bi,s1.tp,sum(s2.bsum) ws,sum(s2.bord) wo
  from ser s1 join ser s2 on s2.rn between greatest(1,s1.rn-(select rw from params)+1) and s1.rn
  group by s1.bi,s1.tp,s1.rn
)
select bs.bs as time_placed,case when of.io then r.ws/nullif(r.wo,0) else null end as average_order_value,s.raw_stats
from bser bs join oflags of on of.bi=bs.bi left join roll r on r.bi=bs.bi cross join stats s
order by bs.bs;
`;
