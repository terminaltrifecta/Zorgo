

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."calculate_meta_vector"("_likes" integer, "_dislikes" integer) RETURNS "public"."vector"
    LANGUAGE "plpgsql"
    AS $$
declare
    ratio       float := coalesce(_likes::float / nullif(_likes + _dislikes,0), 0.5);
    dislike_r   float := 1 - ratio;
begin
    /*
      Toy encoding:
        0  like ratio         1  dislike ratio
        2  likes count        3  dislikes count
        4-15 zeros (reserve for future)
    */
    return array[
        ratio,
        dislike_r,
        _likes::float,
        _dislikes::float,
        0,0,0,0,0,0,0,0,0,0,0,0
    ]::vector;
end;
$$;


ALTER FUNCTION "public"."calculate_meta_vector"("_likes" integer, "_dislikes" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) RETURNS "public"."vector"
    LANGUAGE "plpgsql" IMMUTABLE STRICT SECURITY DEFINER
    AS $$
DECLARE
  v float8[] := ARRAY[
        COALESCE(p_like_count ,0)::float8,
        COALESCE(p_dislike_count,0)::float8,
        COALESCE(p_order_count ,0)::float8
     ];
BEGIN
  RETURN (v || array_fill(0::float8, ARRAY[13]))::vector;
END;
$$;


ALTER FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_order_from_temp"("p_temporary_order_id" integer) RETURNS "jsonb"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  temp_order_record    RECORD;
  customer_record      RECORD;
  new_order_id         INTEGER;
  cart_item            JSONB;
  component_item       JSONB;
  new_order_item_id    BIGINT;
  total_price          INTEGER := 0;
  item_price           INTEGER;
BEGIN
  -- 1. Fetch temp order
  SELECT * INTO temp_order_record
  FROM   staging.temporary_orders
  WHERE  temporary_order_id = p_temporary_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Temporary order not found with ID: %', p_temporary_order_id;
  END IF;

  -- 2. Find or create customer
  SELECT *
  INTO   customer_record
  FROM   staging.customers
  WHERE  phone_number = temp_order_record.phone::bigint
  LIMIT  1;

  IF NOT FOUND THEN
    INSERT INTO staging.customers (
      first_name, last_name, email, phone_number
    ) VALUES (
      COALESCE(temp_order_record.first_name, ''),
      COALESCE(temp_order_record.last_name,  ''),
      COALESCE(temp_order_record.email,     ''),
      NULLIF(temp_order_record.phone, '')::bigint
    ) RETURNING * INTO customer_record;
  END IF;

  -- 3. Create order header
  INSERT INTO staging.orders (
    customer_id, location_id, order_type_id, order_method,
    time_placed, time_requested, order_status
  ) VALUES (
    customer_record.customer_id,
    temp_order_record.location_id,
    1, 1,                      -- order_type / method
    NOW(),
    COALESCE(
      temp_order_record.time_created +
      (temp_order_record.time_requested || ' minutes')::interval,
      NOW() + interval '15 minutes'
    ),
    1
  ) RETURNING order_id INTO new_order_id;

  -- 4. Promote each cart item
  FOR cart_item IN SELECT * FROM jsonb_array_elements(temp_order_record.cart->'items')
  LOOP
    -- calculate item price
    item_price := (cart_item->>'base_price')::int;
    FOR component_item IN SELECT * FROM jsonb_array_elements(cart_item->'components')
    LOOP
      item_price := item_price + COALESCE((component_item->>'upcharge_price')::int,0);
    END LOOP;
    item_price := item_price * (cart_item->>'quantity')::int;
    total_price := total_price + item_price;

    -- insert into order_items
    INSERT INTO staging.order_items (
      order_id, item_id, quantity, comments
    ) VALUES (
      new_order_id,
      (cart_item->>'item_id')::int,
      (cart_item->>'quantity')::smallint,
      cart_item->>'comments'
    ) RETURNING order_item_id INTO new_order_item_id;

    -- insert components
    FOR component_item IN SELECT * FROM jsonb_array_elements(cart_item->'components')
    LOOP
      INSERT INTO staging.order_item_details (
        order_item_id, component_id, quantity_servings,
        price_per_serving_at_order, is_base_component, upcharge_at_order
      ) VALUES (
        new_order_item_id,
        (component_item->>'component_id')::int,
        (component_item->>'quantity_servings')::smallint,
        (component_item->>'price_per_serving_at_order')::smallint,
        (component_item->>'is_base_component')::boolean,
        (component_item->>'upcharge_price')::int
      );
    END LOOP;
  END LOOP;

  -- 5. Clean up temp order
  DELETE FROM staging.temporary_orders
  WHERE  temporary_order_id = p_temporary_order_id;

  -- 6. Return
  RETURN jsonb_build_object(
    'success', true,
    'order_id', new_order_id,
    'customer_id', customer_record.customer_id,
    'total_estimated_price', total_price,
    'message', 'Order created successfully'
  );

EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Error creating order: %', SQLERRM;
    RETURN jsonb_build_object(
      'success', false,
      'error',   SQLERRM,
      'message', 'Failed to create order'
    );
END;
$$;


ALTER FUNCTION "public"."create_order_from_temp"("p_temporary_order_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_customers_who_have_ordered"() RETURNS TABLE("customer_id" bigint, "first_name" "text", "last_name" "text", "phone_number" "text")
    LANGUAGE "sql"
    AS $$
    SELECT DISTINCT
        c.customer_id,
        c.first_name,
        c.last_name,
        c.phone_number
    FROM staging.orders o
    JOIN staging.customers c ON o.customer_id = c.customer_id
    WHERE c.phone_number IS NOT NULL;
$$;


ALTER FUNCTION "public"."get_customers_who_have_ordered"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_customers_who_have_ordered"("days_since_last_order" integer) RETURNS TABLE("customer_id" integer, "phone_number" "text", "last_order_date" timestamp with time zone)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        c.customer_id,
        c.phone_number::text,
        MAX(o.time_placed) as last_order_date
    FROM
        staging.customers c
    JOIN
        staging.orders o ON c.customer_id = o.customer_id
    WHERE
        c.phone_number IS NOT NULL AND c.phone_number::text != ''
        AND o.time_placed >= NOW() - (days_since_last_order || ' days')::interval
    GROUP BY
        c.customer_id, c.phone_number;
END;
$$;


ALTER FUNCTION "public"."get_customers_who_have_ordered"("days_since_last_order" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_location_ingredients"("p_location_id" integer) RETURNS TABLE("location_ingredient_id" integer, "location_id" integer, "ingredient_id" integer, "current_quantity" numeric, "low_threshold" numeric, "zorgo_ingredient_id" integer, "ingredient_name" character varying, "is_processed" boolean)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    li.location_ingredient_id,
    li.location_id,
    li.ingredient_id,
    li.current_quantity,
    li.low_threshold,
    COALESCE(i.zorgo_ingredient_id, li.ingredient_id) as zorgo_ingredient_id,
    COALESCE(zi_franchise.name, zi_direct.name) as ingredient_name,
    COALESCE(i.is_processed, false) as is_processed
  FROM staging.location_ingredients li
  LEFT JOIN staging.ingredients i ON li.ingredient_id = i.id
  LEFT JOIN staging.zorgo_ingredients zi_franchise ON i.zorgo_ingredient_id = zi_franchise.id
  LEFT JOIN staging.zorgo_ingredients zi_direct ON li.ingredient_id = zi_direct.id
  WHERE li.location_id = p_location_id;
END;
$$;


ALTER FUNCTION "public"."get_location_ingredients"("p_location_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_performance_summary"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_location_id" bigint DEFAULT NULL::bigint) RETURNS TABLE("location_id" bigint, "location_name" "text", "total_sales" numeric, "order_count" bigint, "average_order_value" numeric)
    LANGUAGE "plpgsql"
    AS $$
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
$$;


ALTER FUNCTION "public"."get_performance_summary"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_location_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_performance_timeseries"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_interval" "text", "p_location_id" bigint DEFAULT NULL::bigint) RETURNS TABLE("interval_start_date" "date", "location_id" bigint, "location_name" "text", "total_sales" numeric, "order_count" bigint, "average_order_value" numeric)
    LANGUAGE "plpgsql"
    AS $$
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
$$;


ALTER FUNCTION "public"."get_performance_timeseries"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_interval" "text", "p_location_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) RETURNS double precision
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    AS $$
    SELECT (string_to_array(trim(both '[]' FROM v::text), ','))[idx]::double precision;
$$;


ALTER FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."category" (
    "category_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."category" OWNER TO "postgres";


ALTER TABLE "public"."category" ALTER COLUMN "category_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."category_category_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."connection_test" (
    "id" bigint NOT NULL,
    "return_value" "text" NOT NULL
);


ALTER TABLE "public"."connection_test" OWNER TO "postgres";


ALTER TABLE "public"."connection_test" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."connection_test_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."customers" (
    "customer_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "email" "text",
    "points" bigint,
    "phone_number" bigint
);


ALTER TABLE "public"."customers" OWNER TO "postgres";


ALTER TABLE "public"."customers" ALTER COLUMN "customer_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."customers_customer_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."franchise" (
    "franchise_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."franchise" OWNER TO "postgres";


ALTER TABLE "public"."franchise" ALTER COLUMN "franchise_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."franchise_franchise_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE OR REPLACE VIEW "public"."franchise_order_details_view" AS
SELECT
    NULL::bigint AS "order_id",
    NULL::timestamp with time zone AS "time_placed",
    NULL::bigint AS "location_id",
    NULL::"text" AS "location_name",
    NULL::bigint AS "franchise_id",
    NULL::"text" AS "franchise_name",
    NULL::bigint AS "item_id",
    NULL::"text" AS "item_name",
    NULL::numeric AS "item_total_value";


ALTER TABLE "public"."franchise_order_details_view" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."items" (
    "item_id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "price" real NOT NULL,
    "ingredients" "json",
    "status_id" smallint NOT NULL,
    "category_id" integer
);


ALTER TABLE "public"."items" OWNER TO "postgres";


ALTER TABLE "public"."items" ALTER COLUMN "item_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."items_item_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."locations" (
    "location_id" bigint NOT NULL,
    "location" "public"."geography" NOT NULL,
    "franchise_id" bigint NOT NULL,
    "schedule" "json",
    "location_name" "text",
    "user_id" "uuid",
    "monday_open" time without time zone,
    "monday_close" time without time zone,
    "tuesday_open" time without time zone,
    "tuesday_close" time without time zone,
    "wednesday_open" time without time zone,
    "wednesday_close" time without time zone,
    "thursday_open" time without time zone,
    "thursday_close" time without time zone,
    "friday_open" time without time zone,
    "friday_close" time without time zone,
    "saturday_open" time without time zone,
    "saturday_close" time without time zone,
    "sunday_open" time without time zone,
    "sunday_close" time without time zone,
    "force_close" boolean DEFAULT false NOT NULL,
    "stripe_account_id" "text",
    "stripe_location_id" "text"
);


ALTER TABLE "public"."locations" OWNER TO "postgres";


COMMENT ON COLUMN "public"."locations"."force_close" IS 'if true the restaurant is forcibly closed';



ALTER TABLE "public"."locations" ALTER COLUMN "location_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."locations_location_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."modifications" (
    "modification_id" bigint NOT NULL,
    "modification" "text" NOT NULL,
    "location_id" bigint NOT NULL,
    "price" bigint NOT NULL,
    "category_id" bigint,
    "item_id" bigint
);


ALTER TABLE "public"."modifications" OWNER TO "postgres";


ALTER TABLE "public"."modifications" ALTER COLUMN "modification_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."modifications_modification_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."modified_ordered_items" (
    "modification_id" bigint NOT NULL,
    "ordered_item_id" bigint NOT NULL
);


ALTER TABLE "public"."modified_ordered_items" OWNER TO "postgres";


COMMENT ON TABLE "public"."modified_ordered_items" IS 'The table where ordered items are linked to modifications';



ALTER TABLE "public"."modified_ordered_items" ALTER COLUMN "modification_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."modified_ordered_items_modification_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."ordered_items" (
    "ordered_item_id" bigint NOT NULL,
    "order_id" bigint NOT NULL,
    "item_id" bigint NOT NULL,
    "quantity" bigint NOT NULL,
    "comments" "text"
);


ALTER TABLE "public"."ordered_items" OWNER TO "postgres";


ALTER TABLE "public"."ordered_items" ALTER COLUMN "ordered_item_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."ordered_items_ordered_item_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."orders" (
    "order_id" bigint NOT NULL,
    "location_id" bigint NOT NULL,
    "customer_id" bigint NOT NULL,
    "time_placed" timestamp with time zone DEFAULT "now"() NOT NULL,
    "location" "public"."geography",
    "is_pickup" boolean NOT NULL,
    "status_id" smallint NOT NULL,
    "time_requested" integer,
    "promo_code" bigint,
    "promotion_id" bigint
);


ALTER TABLE "public"."orders" OWNER TO "postgres";


COMMENT ON COLUMN "public"."orders"."time_requested" IS 'offset from time placed to time requested';



ALTER TABLE "public"."orders" ALTER COLUMN "order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."orders_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."popularity" (
    "item_id" integer NOT NULL,
    "total_quantity" integer NOT NULL
);


ALTER TABLE "public"."popularity" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."promotion_types" (
    "id" bigint NOT NULL,
    "name" "text"
);


ALTER TABLE "public"."promotion_types" OWNER TO "postgres";


ALTER TABLE "public"."promotion_types" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."promotion_types_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."promotions" (
    "id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "discount_value" double precision NOT NULL,
    "start_date" timestamp without time zone NOT NULL,
    "end_date" timestamp without time zone NOT NULL,
    "franchise_id" integer,
    "location_id" integer,
    "item_id" integer,
    "customer_id" integer,
    "promotion_type_id" bigint,
    CONSTRAINT "check_franchise_or_location" CHECK (((("franchise_id" IS NOT NULL) AND ("location_id" IS NULL)) OR (("franchise_id" IS NULL) AND ("location_id" IS NOT NULL)) OR (("franchise_id" IS NULL) AND ("location_id" IS NULL))))
);


ALTER TABLE "public"."promotions" OWNER TO "postgres";


ALTER TABLE "public"."promotions" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."promotions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."realtime_metrics" (
    "location_id" integer NOT NULL,
    "order_rate" numeric
);


ALTER TABLE "public"."realtime_metrics" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."status" (
    "status_id" smallint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."status" OWNER TO "postgres";


ALTER TABLE "public"."status" ALTER COLUMN "status_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."status_status_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."temporary_orders" (
    "cart" "jsonb" NOT NULL,
    "time_created" timestamp with time zone DEFAULT "now"(),
    "time_requested" integer,
    "location_id" bigint,
    "temporary_order_id" integer NOT NULL,
    "promotion_id" bigint,
    "first_name" "text",
    "last_name" "text",
    "phone" "text"
);


ALTER TABLE "public"."temporary_orders" OWNER TO "postgres";


COMMENT ON TABLE "public"."temporary_orders" IS 'Where the magic happens...';



COMMENT ON COLUMN "public"."temporary_orders"."time_requested" IS 'the time is measured in minutes after the temporary order is created';



ALTER TABLE "public"."temporary_orders" ALTER COLUMN "temporary_order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."temporary_orders_temporary_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



ALTER TABLE ONLY "public"."category"
    ADD CONSTRAINT "category_category_id_key" UNIQUE ("category_id");



ALTER TABLE ONLY "public"."category"
    ADD CONSTRAINT "category_pkey" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "public"."connection_test"
    ADD CONSTRAINT "connection_test_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "public"."franchise"
    ADD CONSTRAINT "franchise_pkey" PRIMARY KEY ("franchise_id");



ALTER TABLE ONLY "public"."items"
    ADD CONSTRAINT "items_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "public"."locations"
    ADD CONSTRAINT "locations_pkey" PRIMARY KEY ("location_id");



ALTER TABLE ONLY "public"."modifications"
    ADD CONSTRAINT "modifications_pkey" PRIMARY KEY ("modification_id");



ALTER TABLE ONLY "public"."modified_ordered_items"
    ADD CONSTRAINT "modified_ordered_items_pkey" PRIMARY KEY ("modification_id", "ordered_item_id");



ALTER TABLE ONLY "public"."ordered_items"
    ADD CONSTRAINT "ordered_items_ordered_item_id_key" UNIQUE ("ordered_item_id");



ALTER TABLE ONLY "public"."ordered_items"
    ADD CONSTRAINT "ordered_items_pkey" PRIMARY KEY ("ordered_item_id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_order_id_key" UNIQUE ("order_id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "public"."popularity"
    ADD CONSTRAINT "popularity_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "public"."promotion_types"
    ADD CONSTRAINT "promotion_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "promotions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."realtime_metrics"
    ADD CONSTRAINT "realtime_metrics_pkey" PRIMARY KEY ("location_id");



ALTER TABLE ONLY "public"."status"
    ADD CONSTRAINT "status_pkey" PRIMARY KEY ("status_id");



ALTER TABLE ONLY "public"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_pkey" PRIMARY KEY ("temporary_order_id");



CREATE INDEX "items_franchise_id_index" ON "public"."items" USING "btree" ("franchise_id");



CREATE INDEX "locations_franchise_id_index" ON "public"."locations" USING "btree" ("franchise_id");



CREATE INDEX "ordered_items_order_id_index" ON "public"."ordered_items" USING "btree" ("order_id");



CREATE INDEX "orders_customer_id_index" ON "public"."orders" USING "btree" ("customer_id");



CREATE INDEX "orders_location_id_index" ON "public"."orders" USING "btree" ("location_id");



CREATE OR REPLACE VIEW "public"."franchise_order_details_view" AS
 WITH "ordered_item_values" AS (
         SELECT "oi"."ordered_item_id",
            "oi"."order_id",
            "i"."item_id",
            "i"."name" AS "item_name",
            ((("i"."price")::numeric + COALESCE("sum"((("m"."price")::numeric / 100.0)), 0.0)) * ("oi"."quantity")::numeric) AS "calculated_item_total_value"
           FROM ((("public"."ordered_items" "oi"
             JOIN "public"."items" "i" ON (("oi"."item_id" = "i"."item_id")))
             LEFT JOIN "public"."modified_ordered_items" "moi" ON (("oi"."ordered_item_id" = "moi"."ordered_item_id")))
             LEFT JOIN "public"."modifications" "m" ON (("moi"."modification_id" = "m"."modification_id")))
          GROUP BY "oi"."ordered_item_id", "i"."item_id", "i"."name", "i"."price", "oi"."quantity"
        )
 SELECT "o"."order_id",
    "o"."time_placed",
    "o"."location_id",
    "l"."location_name",
    "l"."franchise_id",
    "f"."name" AS "franchise_name",
    "oiv"."item_id",
    "oiv"."item_name",
    "oiv"."calculated_item_total_value" AS "item_total_value"
   FROM ((("public"."orders" "o"
     JOIN "public"."locations" "l" ON (("o"."location_id" = "l"."location_id")))
     JOIN "public"."franchise" "f" ON (("l"."franchise_id" = "f"."franchise_id")))
     JOIN "ordered_item_values" "oiv" ON (("o"."order_id" = "oiv"."order_id")))
  WHERE ("o"."status_id" = 2);



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "fk_customer" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "fk_franchise" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchise"("franchise_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "fk_item" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."popularity"
    ADD CONSTRAINT "fk_item_id" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id");



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "fk_location" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."items"
    ADD CONSTRAINT "items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."category"("category_id");



ALTER TABLE ONLY "public"."items"
    ADD CONSTRAINT "items_franchise_id_foreign" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchise"("franchise_id");



ALTER TABLE ONLY "public"."items"
    ADD CONSTRAINT "items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "public"."status"("status_id");



ALTER TABLE ONLY "public"."locations"
    ADD CONSTRAINT "locations_franchise_id_foreign" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchise"("franchise_id");



ALTER TABLE ONLY "public"."modified_ordered_items"
    ADD CONSTRAINT "modifications" FOREIGN KEY ("modification_id") REFERENCES "public"."modifications"("modification_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."modifications"
    ADD CONSTRAINT "modifications_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."category"("category_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."modifications"
    ADD CONSTRAINT "modifications_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."modifications"
    ADD CONSTRAINT "modifications_location_id_foreign" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id");



ALTER TABLE ONLY "public"."modified_ordered_items"
    ADD CONSTRAINT "ordered_items" FOREIGN KEY ("ordered_item_id") REFERENCES "public"."ordered_items"("ordered_item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ordered_items"
    ADD CONSTRAINT "ordered_items_item_id_foreign" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id");



ALTER TABLE ONLY "public"."ordered_items"
    ADD CONSTRAINT "ordered_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_customer_id_foreign" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_location_id_foreign" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_promo_code_fkey" FOREIGN KEY ("promo_code") REFERENCES "public"."promotions"("id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "public"."promotions"("id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_status_id_foreign" FOREIGN KEY ("status_id") REFERENCES "public"."status"("status_id");



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "promotions_promotion_type_id_fkey" FOREIGN KEY ("promotion_type_id") REFERENCES "public"."promotion_types"("id");



ALTER TABLE ONLY "public"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id");



ALTER TABLE ONLY "public"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "public"."promotions"("id");



CREATE POLICY "ALLOW PEOPLE TO UPDATE THE FUCKING ORDER STATUS I HATE RLS" ON "public"."orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Enable customer creation via service" ON "public"."customers" FOR INSERT TO "service_role" WITH CHECK (true);



CREATE POLICY "Enable customer updates via service" ON "public"."customers" FOR UPDATE TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "Enable delete for authenticated users only" ON "public"."items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "Enable delete for authenticated users only" ON "public"."modifications" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."locations" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."modifications" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Enable ordered_items access based on location user_id" ON "public"."ordered_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."orders"
     JOIN "public"."locations" ON (("orders"."location_id" = "locations"."location_id")))
  WHERE (("ordered_items"."order_id" = "orders"."order_id") AND ("locations"."user_id" = "auth"."uid"())))));



CREATE POLICY "Enable orders access based on location user_id" ON "public"."orders" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."locations"
  WHERE (("locations"."location_id" = "orders"."location_id") AND ("locations"."user_id" = "auth"."uid"())))));



CREATE POLICY "Enable read access for all users" ON "public"."customers" FOR SELECT TO "authenticated", "service_role" USING (true);



CREATE POLICY "Enable read access for authenticated users" ON "public"."franchise" FOR SELECT USING (("auth"."role"() = 'authenticated'::"text"));



CREATE POLICY "Enable select for modified items based on location user" ON "public"."modified_ordered_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM (("public"."ordered_items"
     JOIN "public"."orders" ON (("ordered_items"."order_id" = "orders"."order_id")))
     JOIN "public"."locations" ON (("orders"."location_id" = "locations"."location_id")))
  WHERE (("modified_ordered_items"."ordered_item_id" = "ordered_items"."ordered_item_id") AND ("locations"."user_id" = "auth"."uid"())))));



CREATE POLICY "Enable update for authenticated users only" ON "public"."items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Makes locations public" ON "public"."locations" FOR SELECT USING (true);



CREATE POLICY "Makes menu publically readable" ON "public"."items" FOR SELECT USING (true);



CREATE POLICY "Makes promotions public" ON "public"."promotions" FOR SELECT USING (true);



CREATE POLICY "Public categories" ON "public"."category" FOR SELECT USING (true);



CREATE POLICY "add promo via tablet" ON "public"."promotions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "allow update mod" ON "public"."modifications" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



ALTER TABLE "public"."category" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."connection_test" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."customers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "enable read access for tablets" ON "public"."promotions" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."franchise" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "insert categories" ON "public"."category" FOR INSERT TO "authenticated" WITH CHECK (true);



ALTER TABLE "public"."items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "let the app read modifications" ON "public"."modifications" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."locations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."modifications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."modified_ordered_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ordered_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."promotion_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."promotions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "publically visible" ON "public"."modifications" FOR SELECT USING (true);



CREATE POLICY "read access" ON "public"."connection_test" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "read modifications" ON "public"."modifications" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."status" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."temporary_orders" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("_likes" integer, "_dislikes" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("_likes" integer, "_dislikes" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("_likes" integer, "_dislikes" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."create_order_from_temp"("p_temporary_order_id" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."create_order_from_temp"("p_temporary_order_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_order_from_temp"("p_temporary_order_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_customers_who_have_ordered"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_customers_who_have_ordered"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_customers_who_have_ordered"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_location_ingredients"("p_location_id" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_location_ingredients"("p_location_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_location_ingredients"("p_location_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_performance_summary"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_location_id" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."get_performance_summary"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_location_id" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_performance_summary"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_location_id" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_performance_timeseries"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_interval" "text", "p_location_id" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."get_performance_timeseries"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_interval" "text", "p_location_id" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_performance_timeseries"("p_franchise_id" bigint, "p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_interval" "text", "p_location_id" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "service_role";



GRANT ALL ON TABLE "public"."category" TO "anon";
GRANT ALL ON TABLE "public"."category" TO "authenticated";
GRANT ALL ON TABLE "public"."category" TO "service_role";



GRANT ALL ON SEQUENCE "public"."category_category_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."category_category_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."category_category_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."connection_test" TO "anon";
GRANT ALL ON TABLE "public"."connection_test" TO "authenticated";
GRANT ALL ON TABLE "public"."connection_test" TO "service_role";



GRANT ALL ON SEQUENCE "public"."connection_test_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."connection_test_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."connection_test_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."customers" TO "anon";
GRANT ALL ON TABLE "public"."customers" TO "authenticated";
GRANT ALL ON TABLE "public"."customers" TO "service_role";



GRANT ALL ON SEQUENCE "public"."customers_customer_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."customers_customer_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."customers_customer_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."franchise" TO "anon";
GRANT ALL ON TABLE "public"."franchise" TO "authenticated";
GRANT ALL ON TABLE "public"."franchise" TO "service_role";



GRANT ALL ON SEQUENCE "public"."franchise_franchise_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."franchise_franchise_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."franchise_franchise_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."franchise_order_details_view" TO "anon";
GRANT ALL ON TABLE "public"."franchise_order_details_view" TO "authenticated";
GRANT ALL ON TABLE "public"."franchise_order_details_view" TO "service_role";



GRANT ALL ON TABLE "public"."items" TO "anon";
GRANT ALL ON TABLE "public"."items" TO "authenticated";
GRANT ALL ON TABLE "public"."items" TO "service_role";



GRANT ALL ON SEQUENCE "public"."items_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."items_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."items_item_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."locations" TO "anon";
GRANT ALL ON TABLE "public"."locations" TO "authenticated";
GRANT ALL ON TABLE "public"."locations" TO "service_role";



GRANT ALL ON SEQUENCE "public"."locations_location_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."locations_location_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."locations_location_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."modifications" TO "anon";
GRANT ALL ON TABLE "public"."modifications" TO "authenticated";
GRANT ALL ON TABLE "public"."modifications" TO "service_role";



GRANT ALL ON SEQUENCE "public"."modifications_modification_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."modifications_modification_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."modifications_modification_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."modified_ordered_items" TO "anon";
GRANT ALL ON TABLE "public"."modified_ordered_items" TO "authenticated";
GRANT ALL ON TABLE "public"."modified_ordered_items" TO "service_role";



GRANT ALL ON SEQUENCE "public"."modified_ordered_items_modification_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."modified_ordered_items_modification_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."modified_ordered_items_modification_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."ordered_items" TO "anon";
GRANT ALL ON TABLE "public"."ordered_items" TO "authenticated";
GRANT ALL ON TABLE "public"."ordered_items" TO "service_role";



GRANT ALL ON SEQUENCE "public"."ordered_items_ordered_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."ordered_items_ordered_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."ordered_items_ordered_item_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."orders" TO "anon";
GRANT ALL ON TABLE "public"."orders" TO "authenticated";
GRANT ALL ON TABLE "public"."orders" TO "service_role";



GRANT ALL ON SEQUENCE "public"."orders_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."orders_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."orders_order_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."popularity" TO "anon";
GRANT ALL ON TABLE "public"."popularity" TO "authenticated";
GRANT ALL ON TABLE "public"."popularity" TO "service_role";



GRANT ALL ON TABLE "public"."promotion_types" TO "anon";
GRANT ALL ON TABLE "public"."promotion_types" TO "authenticated";
GRANT ALL ON TABLE "public"."promotion_types" TO "service_role";



GRANT ALL ON SEQUENCE "public"."promotion_types_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."promotion_types_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."promotion_types_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."promotions" TO "anon";
GRANT ALL ON TABLE "public"."promotions" TO "authenticated";
GRANT ALL ON TABLE "public"."promotions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."promotions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."promotions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."promotions_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."realtime_metrics" TO "anon";
GRANT ALL ON TABLE "public"."realtime_metrics" TO "authenticated";
GRANT ALL ON TABLE "public"."realtime_metrics" TO "service_role";



GRANT ALL ON TABLE "public"."status" TO "anon";
GRANT ALL ON TABLE "public"."status" TO "authenticated";
GRANT ALL ON TABLE "public"."status" TO "service_role";



GRANT ALL ON SEQUENCE "public"."status_status_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."status_status_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."status_status_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."temporary_orders" TO "anon";
GRANT ALL ON TABLE "public"."temporary_orders" TO "authenticated";
GRANT ALL ON TABLE "public"."temporary_orders" TO "service_role";



GRANT ALL ON SEQUENCE "public"."temporary_orders_temporary_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."temporary_orders_temporary_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."temporary_orders_temporary_order_id_seq" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "service_role";






RESET ALL;
