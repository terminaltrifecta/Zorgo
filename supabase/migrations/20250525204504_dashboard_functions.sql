set check_function_bodies = off;

create or replace view "public"."franchise_order_details_view" as  WITH ordered_item_values AS (
         SELECT oi.ordered_item_id,
            oi.order_id,
            i.item_id,
            i.name AS item_name,
            (((i.price)::numeric + COALESCE(sum(((m.price)::numeric / 100.0)), 0.0)) * (oi.quantity)::numeric) AS calculated_item_total_value
           FROM (((ordered_items oi
             JOIN items i ON ((oi.item_id = i.item_id)))
             LEFT JOIN modified_ordered_items moi ON ((oi.ordered_item_id = moi.ordered_item_id)))
             LEFT JOIN modifications m ON ((moi.modification_id = m.modification_id)))
          GROUP BY oi.ordered_item_id, i.item_id, i.name, i.price, oi.quantity
        )
 SELECT o.order_id,
    o.time_placed,
    o.location_id,
    l.location_name,
    l.franchise_id,
    f.name AS franchise_name,
    oiv.item_id,
    oiv.item_name,
    oiv.calculated_item_total_value AS item_total_value
   FROM (((orders o
     JOIN locations l ON ((o.location_id = l.location_id)))
     JOIN franchise f ON ((l.franchise_id = f.franchise_id)))
     JOIN ordered_item_values oiv ON ((o.order_id = oiv.order_id)))
  WHERE (o.status_id = 2);


CREATE OR REPLACE FUNCTION public.get_performance_summary(p_franchise_id bigint, p_start_date timestamp with time zone, p_end_date timestamp with time zone, p_location_id bigint DEFAULT NULL::bigint)
 RETURNS TABLE(location_id bigint, location_name text, total_sales numeric, order_count bigint, average_order_value numeric)
 LANGUAGE plpgsql
AS $function$
BEGIN
    RETURN QUERY
    WITH relevant_orders_summary AS (
        -- Aggregate sales per order from the view, within the date range and franchise/location scope
        SELECT
            fodv.order_id,
            fodv.location_id,
            fodv.location_name,
            SUM(fodv.item_total_value) AS order_total_sales -- This will be NUMERIC from the view
        FROM
            franchise_order_details_view fodv
        WHERE
            fodv.franchise_id = p_franchise_id
            AND (fodv.location_id = p_location_id OR p_location_id IS NULL)
            AND fodv.time_placed >= p_start_date
            AND fodv.time_placed <= p_end_date
        GROUP BY
            fodv.order_id, fodv.location_id, fodv.location_name
    )
    -- Final aggregation per location
    SELECT
        ros.location_id,
        ros.location_name,
        COALESCE(SUM(ros.order_total_sales), 0.0::NUMERIC) AS total_sales, -- Ensure 0.0 is NUMERIC
        COUNT(DISTINCT ros.order_id) AS order_count,
        CASE
            WHEN COUNT(DISTINCT ros.order_id) > 0 THEN (COALESCE(SUM(ros.order_total_sales), 0.0::NUMERIC) / COUNT(DISTINCT ros.order_id))
            ELSE 0.0::NUMERIC -- Ensure 0.0 is NUMERIC
        END AS average_order_value
    FROM
        relevant_orders_summary ros
    GROUP BY
        ros.location_id, ros.location_name
    ORDER BY
        total_sales DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_performance_timeseries(p_franchise_id bigint, p_start_date timestamp with time zone, p_end_date timestamp with time zone, p_interval text, p_location_id bigint DEFAULT NULL::bigint)
 RETURNS TABLE(interval_start_date date, location_id bigint, location_name text, total_sales numeric, order_count bigint, average_order_value numeric)
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF p_interval NOT IN ('day', 'month', 'year') THEN
        RAISE EXCEPTION 'Invalid interval value. Allowed values are: day, month, year.';
    END IF;

    RETURN QUERY
    WITH relevant_orders_for_timeseries AS (
        -- Aggregate sales per order from the view, with time_placed for bucketing
        SELECT
            fodv.order_id,
            fodv.location_id,
            fodv.location_name,
            fodv.time_placed,
            SUM(fodv.item_total_value) AS order_total_sales -- This will be NUMERIC from the view
        FROM
            franchise_order_details_view fodv
        WHERE
            fodv.franchise_id = p_franchise_id
            AND (fodv.location_id = p_location_id OR p_location_id IS NULL)
            AND fodv.time_placed >= p_start_date
            AND fodv.time_placed <= p_end_date
        GROUP BY
            fodv.order_id, fodv.location_id, fodv.location_name, fodv.time_placed
    )
    -- Group orders by the specified time interval and location
    SELECT
        DATE_TRUNC(p_interval, rots.time_placed)::DATE AS interval_start_date,
        rots.location_id,
        rots.location_name,
        COALESCE(SUM(rots.order_total_sales), 0.0::NUMERIC) AS total_sales, -- Ensure 0.0 is NUMERIC
        COUNT(DISTINCT rots.order_id) AS order_count,
        CASE
            WHEN COUNT(DISTINCT rots.order_id) > 0 THEN (COALESCE(SUM(rots.order_total_sales), 0.0::NUMERIC) / COUNT(DISTINCT rots.order_id))
            ELSE 0.0::NUMERIC -- Ensure 0.0 is NUMERIC
        END AS average_order_value
    FROM
        relevant_orders_for_timeseries rots
    GROUP BY
        interval_start_date, rots.location_id, rots.location_name
    ORDER BY
        interval_start_date ASC, rots.location_id ASC;
END;
$function$
;


