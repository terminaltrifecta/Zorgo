CREATE OR REPLACE FUNCTION public.get_performance_timeseries(p_franchise_id bigint, p_start_date timestamp with time zone, p_end_date timestamp with time zone, p_interval text, p_location_id bigint DEFAULT NULL::bigint)
 RETURNS TABLE(interval_start_date date, location_id bigint, location_name text, total_sales numeric, order_count bigint, average_order_value numeric)
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF p_interval NOT IN ('day', 'week', 'month', 'year') THEN
        RAISE EXCEPTION 'Invalid interval value. Allowed values are: day, week, month, year.';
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