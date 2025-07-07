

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


CREATE EXTENSION IF NOT EXISTS "pgsodium";






COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE SCHEMA IF NOT EXISTS "staging";


ALTER SCHEMA "staging" OWNER TO "postgres";


CREATE EXTENSION IF NOT EXISTS "moddatetime" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgjwt" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "postgis" WITH SCHEMA "public";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";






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


CREATE OR REPLACE FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    z_id INT;
    i_id INT;
BEGIN
    SELECT id INTO z_id
    FROM   staging.zorgo_ingredients
    WHERE  lower(name)=lower(ing_name) LIMIT 1;

    IF z_id IS NULL THEN
        INSERT INTO staging.zorgo_ingredients(name)
        VALUES (ing_name) RETURNING id INTO z_id;
    END IF;

    SELECT id INTO i_id
    FROM   staging.ingredients
    WHERE  franchise_id = fr_id
      AND  zorgo_ingredient_id = z_id
    LIMIT 1;

    IF i_id IS NULL THEN
        INSERT INTO staging.ingredients(franchise_id,zorgo_ingredient_id,is_processed)
        VALUES (fr_id,z_id,FALSE) RETURNING id INTO i_id;
    END IF;

    RETURN i_id;
END;
$$;


ALTER FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    ingredient_record RECORD;
    location_ingredient_id_val INT;
    location_component_id_val INT;
BEGIN
    -- Decrement raw ingredients
    FOR ingredient_record IN 
        SELECT ingredient_id, grams_per_serving 
        FROM staging.component_ingredients 
        WHERE component_id = p_component_id
    LOOP
        SELECT location_ingredient_id INTO location_ingredient_id_val 
        FROM staging.location_ingredients 
        WHERE location_id = p_location_id AND ingredient_id = ingredient_record.ingredient_id;

        -- This will throw an error if not enough stock, which is desired behavior
        UPDATE staging.location_ingredients
        SET current_quantity = current_quantity - (ingredient_record.grams_per_serving * p_servings_to_prepare)
        WHERE location_ingredient_id = location_ingredient_id_val;
    END LOOP;

    -- Increment prepared component stock
    SELECT location_component_id INTO location_component_id_val 
    FROM staging.location_components 
    WHERE location_id = p_location_id AND component_id = p_component_id;

    UPDATE staging.location_components
    SET current_quantity = current_quantity + p_servings_to_prepare
    WHERE location_component_id = location_component_id_val;
END;
$$;


ALTER FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."create_component"("p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_low_threshold" numeric, "p_current_quantity" numeric) RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    new_component_id INT;
    ingredient_record JSONB;
BEGIN
    -- 1. create component
    INSERT INTO staging.components
        (franchise_id, name, component_type_id, serving_weight, in_container)
    VALUES (
        (p_component_data->>'franchise_id')::INT,
        p_component_data->>'name',
        (p_component_data->>'component_type_id')::INT,
        (p_component_data->>'serving_weight')::NUMERIC,
        p_is_stored_in_container
    )
    RETURNING id INTO new_component_id;

    -- 2. link ingredients
    FOR ingredient_record IN
        SELECT * FROM jsonb_array_elements(p_ingredients_data)
    LOOP
        INSERT INTO staging.component_ingredients
            (component_id, ingredient_id, grams_per_serving)
        VALUES (
            new_component_id,
            (ingredient_record->>'ingredient_id')::INT,
            (ingredient_record->>'grams_per_serving')::NUMERIC
        );
    END LOOP;

    -- 3. if stored in container – link container & insert stock
    IF p_is_stored_in_container THEN
        INSERT INTO staging.component_containers
            (component_id, container_id, servings_per_container)
        VALUES (
            new_component_id,
            (p_component_data->>'container_id')::INT,
            p_quantity_per_container
        );
    END IF;

    -- 4. insert stock row (always grams now)
    INSERT INTO staging.location_components
        (location_id, component_id, current_quantity_grams, low_threshold)
    VALUES (
        p_location_id,
        new_component_id,
        p_current_quantity,   -- already grams (front-end converts if needed)
        p_low_threshold       -- already grams
    );

    RETURN new_component_id;
END;
$$;


ALTER FUNCTION "staging"."create_component"("p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_low_threshold" numeric, "p_current_quantity" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."create_customer_order"("p_order_data" "jsonb", "p_ordered_items_data" "jsonb") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    new_order_id INT;
    item_record JSONB;
    detail_record JSONB;
    new_order_item_id INT;
BEGIN
    -- Stock check logic would go here before starting the transaction.
    -- If stock is insufficient, RAISE EXCEPTION('Not enough stock for component X');

    INSERT INTO staging.orders (customer_id, location_id, order_type, order_method, time_placed, time_requested)
    VALUES (
        (p_order_data->>'customer_id')::INT,
        (p_order_data->>'location_id')::INT,
        (p_order_data->>'order_type')::SMALLINT,
        (p_order_data->>'order_method')::SMALLINT,
        (p_order_data->>'time_placed')::TIMESTAMP,
        (p_order_data->>'time_requested')::TIMESTAMP
    ) RETURNING order_id INTO new_order_id;

    FOR item_record IN SELECT * FROM jsonb_array_elements(p_ordered_items_data)
    LOOP
        INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order)
        VALUES (
            new_order_id,
            (item_record->>'item_id')::INT,
            (item_record->>'quantity')::SMALLINT,
            (item_record->>'price_at_order')::INT
        ) RETURNING order_item_id INTO new_order_item_id;

        FOR detail_record IN SELECT * FROM jsonb_array_elements(item_record->'details')
        LOOP
            INSERT INTO staging.order_item_details (ordered_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order)
            VALUES (
                new_order_item_id,
                (detail_record->>'component_id')::INT,
                (detail_record->>'quantity_servings')::SMALLINT,
                NULL, -- price_per_serving_at_order not in interface
                (detail_record->>'is_base_component')::BOOLEAN,
                (detail_record->>'upcharge_at_order')::INT
            );
            
            -- Decrement component inventory
            PERFORM staging.inventory_transaction(
                (p_order_data->>'location_id')::INT,
                (detail_record->>'component_id')::INT,
                'component',
                -1 * (detail_record->>'quantity_servings')::DECIMAL * (item_record->>'quantity')::DECIMAL,
                (SELECT id FROM staging.component_types WHERE type_name = 'Sale'),
                'Sale from order ' || new_order_id
            );
        END LOOP;
    END LOOP;

    RETURN new_order_id;
END;
$$;


ALTER FUNCTION "staging"."create_customer_order"("p_order_data" "jsonb", "p_ordered_items_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."create_ingredient"("p_franchise_id" integer, "p_zorgo_ingredient_id" integer, "p_is_processed" boolean, "p_constituents_data" "jsonb", "p_location_id" integer, "p_current_quantity" numeric, "p_low_threshold" numeric, "p_price_per_unit" numeric, "p_notes" "text") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$DECLARE
    new_ingredient_id INT;
    constituent_record JSONB;
BEGIN
    INSERT INTO staging.ingredients (franchise_id, zorgo_ingredient_id, is_processed)
    VALUES (p_franchise_id, p_zorgo_ingredient_id, p_is_processed)
    RETURNING id INTO new_ingredient_id;

    INSERT INTO staging.location_ingredients (
        location_id, 
        ingredient_id, 
        current_quantity, 
        low_threshold, 
        price_per_unit, 
        notes
    ) 
    VALUES (
        p_location_id, 
        new_ingredient_id, 
        p_current_quantity, 
        p_low_threshold, 
        p_price_per_unit, 
        p_notes
    );

    IF p_is_processed AND p_constituents_data IS NOT NULL THEN
        FOR constituent_record IN SELECT * FROM jsonb_array_elements(p_constituents_data)
        LOOP
            INSERT INTO staging.ingredient_constituents (processed_ingredient_id, constituent_ingredient_id, percentage)
            VALUES (
                new_ingredient_id,
                (constituent_record->>'constituent_ingredient_id')::INT,
                (constituent_record->>'percentage')::DECIMAL
            );
        END LOOP;
    END IF;

    RETURN new_ingredient_id;
END;$$;


ALTER FUNCTION "staging"."create_ingredient"("p_franchise_id" integer, "p_zorgo_ingredient_id" integer, "p_is_processed" boolean, "p_constituents_data" "jsonb", "p_location_id" integer, "p_current_quantity" numeric, "p_low_threshold" numeric, "p_price_per_unit" numeric, "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."create_items"("p_items_data" "jsonb") RETURNS integer[]
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    item_record JSONB;
    variant_record JSONB;
    rule_record JSONB;
    option_record JSONB;
    bundle_record JSONB;
    component_record JSONB;
    new_base_item_id INT;
    new_item_id INT;
    new_rule_id INT;
    created_ids INT[] := ARRAY[]::INT[];
BEGIN
    FOR item_record IN SELECT * FROM jsonb_array_elements(p_items_data)
    LOOP
        -- Create the base item
        INSERT INTO staging.base_items (name, franchise_id, category_id, status_id)
        VALUES (
            item_record->>'name',
            (item_record->>'franchise_id')::INT,
            (item_record->>'category_id')::INT,
            (item_record->>'status_id')::INT
        ) RETURNING base_item_id INTO new_base_item_id;

        -- Create item rules
        FOR rule_record IN SELECT * FROM jsonb_array_elements(item_record->'rules')
        LOOP
            INSERT INTO staging.item_rules (item_id, group_name, min_selection, max_selection, included_quantity)
            VALUES (
                new_base_item_id,
                rule_record->>'group_name',
                (rule_record->>'min_selection')::SMALLINT,
                (rule_record->>'max_selection')::SMALLINT,
                (rule_record->>'included_quantity')::SMALLINT
            ) RETURNING rule_id INTO new_rule_id;

            FOR option_record IN SELECT * FROM jsonb_array_elements(rule_record->'options')
            LOOP
                INSERT INTO staging.item_rule_options (rule_id, component_id, upcharge_price)
                VALUES (
                    new_rule_id,
                    (option_record->>'component_id')::INT,
                    (option_record->>'upcharge_price')::INT
                );
            END LOOP;
        END LOOP;
        
        -- Create bundled items
        FOR bundle_record IN SELECT * FROM jsonb_array_elements(item_record->'bundled_items')
        LOOP
            INSERT INTO staging.bundled_items (bundled_item_id, included_item_id, quantity)
            VALUES (
                new_base_item_id,
                (bundle_record->>'included_item_id')::INT,
                (bundle_record->>'quantity')::SMALLINT
            );
        END LOOP;

        -- Create variants (items) and their components
        FOR variant_record IN SELECT * FROM jsonb_array_elements(item_record->'variants')
        LOOP
            INSERT INTO staging.items (base_item_id, name, price, status_id)
            VALUES (
                new_base_item_id,
                variant_record->>'name',
                (variant_record->>'price')::INT,
                (variant_record->>'status_id')::SMALLINT
            ) RETURNING item_id INTO new_item_id;
            
            -- NOTE: This links to the item (variant) ID, per the updated schema.
            FOR component_record IN SELECT * FROM jsonb_array_elements(variant_record->'components')
            LOOP
                INSERT INTO staging.item_components (item_id, component_id, servings_per_item)
                VALUES (
                    new_item_id,
                    (component_record->>'component_id')::INT,
                    (component_record->>'servings_per_item')::DECIMAL
                );
            END LOOP;
        END LOOP;

        created_ids := array_append(created_ids, new_base_item_id);
    END LOOP;

    RETURN created_ids;
END;
$$;


ALTER FUNCTION "staging"."create_items"("p_items_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."create_order_from_temp"("p_temporary_order_id" integer) RETURNS "jsonb"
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


ALTER FUNCTION "staging"."create_order_from_temp"("p_temporary_order_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."create_supplier"("p_supplier_data" "jsonb") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$DECLARE
    new_supplier_id INT;
BEGIN
    INSERT INTO staging.suppliers (
        name,
        email,
        phone_number,
        location,
        categories,
        location_id
    )
    VALUES (
        p_supplier_data->>'name',
        p_supplier_data->>'email',
        p_supplier_data->>'phone_number',
        p_supplier_data->>'location',
        string_to_array(p_supplier_data->>'categories', ','),
        (p_supplier_data->>'location_id')::INT
    ) RETURNING id INTO new_supplier_id;

    RETURN new_supplier_id;
END;$$;


ALTER FUNCTION "staging"."create_supplier"("p_supplier_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."create_supplier_order"("p_location_id" integer, "p_supplier_id" integer, "p_status_id" integer, "p_order_items_data" "jsonb") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    new_order_id INT;
BEGIN
    INSERT INTO staging.supplier_orders (location_id, supplier_id, status_id)
    VALUES (p_location_id, p_supplier_id, p_status_id)
    RETURNING id INTO new_order_id;

    INSERT INTO staging.supplier_order_items (order_id, ingredient_id, grams_per_package, price_per_package, quantity)
    SELECT
        new_order_id,
        (value->>'ingredient_id')::INT,
        (value->>'grams_per_package')::INT,
        (value->>'price_per_package')::INT,
        (value->>'quantity')::INT
    FROM jsonb_array_elements(p_order_items_data);

    RETURN new_order_id;
END;
$$;


ALTER FUNCTION "staging"."create_supplier_order"("p_location_id" integer, "p_supplier_id" integer, "p_status_id" integer, "p_order_items_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."delete_component"("p_component_id" integer) RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$BEGIN
    IF EXISTS (
        SELECT 1 FROM staging.item_components WHERE component_id = p_component_id
    ) OR EXISTS (
        SELECT 1 FROM staging.item_rule_options WHERE component_id = p_component_id
    ) THEN
        RETURN 'Error: Component is in use in a menu item or rule.';
    END IF;

    DELETE FROM staging.component_ingredients WHERE component_id = p_component_id;
    DELETE FROM staging.component_containers WHERE component_id = p_component_id;
    DELETE FROM staging.location_components WHERE component_id = p_component_id;

    DELETE FROM staging.components WHERE id = p_component_id;

    RETURN 'Component deleted successfully.';
END;$$;


ALTER FUNCTION "staging"."delete_component"("p_component_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$BEGIN
    IF EXISTS (SELECT 1 FROM staging.component_ingredients WHERE ingredient_id = p_ingredient_id) THEN
        RETURN 'Error: Ingredient is used in a component recipe.';
    ELSE
        DELETE FROM staging.location_ingredients WHERE ingredient_id = p_ingredient_id;
        DELETE FROM staging.ingredient_constituents WHERE processed_ingredient_id = p_ingredient_id OR constituent_ingredient_id = p_ingredient_id;
        DELETE FROM staging.ingredients WHERE id = p_ingredient_id;
        RETURN 'Ingredient deleted successfully.';
    END IF;
END;$$;


ALTER FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."delete_item"("p_base_item_id" integer) RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM staging.order_items WHERE item_id IN (SELECT item_id FROM staging.items WHERE base_item_id = p_base_item_id)) THEN
        -- Item has been ordered, perform a soft delete (archive)
        UPDATE staging.base_items SET status_id = (SELECT id FROM staging.order_statuses WHERE status_name = 'Archived') WHERE base_item_id = p_base_item_id;
        UPDATE staging.items SET status_id = (SELECT id FROM staging.order_statuses WHERE status_name = 'Archived') WHERE base_item_id = p_base_item_id;
        RETURN 'Item has been ordered and was archived.';
    ELSE
        -- Item has not been ordered, perform a hard delete
        -- The CASCADE constraints in the DB will handle child records.
        DELETE FROM staging.base_items WHERE base_item_id = p_base_item_id;
        RETURN 'Item permanently deleted.';
    END IF;
END;
$$;


ALTER FUNCTION "staging"."delete_item"("p_base_item_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$BEGIN
    DELETE FROM staging.suppliers
    WHERE id = (p_supplier_data->>'id')::INT;

    RETURN (p_supplier_data->>'id')::INT;
END;$$;


ALTER FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) RETURNS TABLE("customer_id" integer, "phone_number" "text", "last_order_date" timestamp with time zone)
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


ALTER FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) RETURNS TABLE("item_id" bigint, "similarity_score" double precision)
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    user_vec public.vector(64);
BEGIN
    SELECT taste_vector INTO user_vec
    FROM staging.user_taste_vectors
    WHERE user_taste_vectors.user_id = p_user_id;

    IF user_vec IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        fv.item_id,
        (1 - (user_vec <=> fv.flavor_vector))::FLOAT AS similarity_score
    FROM staging.item_flavor_vectors fv
    ORDER BY user_vec <=> fv.flavor_vector
    LIMIT p_limit;
END;
$$;


ALTER FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text" DEFAULT NULL::"text") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    transaction_id INT;
    location_item_id INT;
BEGIN
    IF p_item_type = 'ingredient' THEN
        SELECT location_ingredient_id INTO location_item_id FROM staging.location_ingredients WHERE location_id = p_location_id AND ingredient_id = p_item_id;
        UPDATE staging.location_ingredients SET current_quantity = current_quantity + p_quantity_change WHERE location_ingredient_id = location_item_id;
        INSERT INTO staging.inventory_transactions (location_ingredient_id, quantity_grams_change, transaction_type_id, notes)
        VALUES (location_item_id, p_quantity_change, p_transaction_type_id, p_notes) RETURNING id INTO transaction_id;
    ELSIF p_item_type = 'component' THEN
        SELECT location_component_id INTO location_item_id FROM staging.location_components WHERE location_id = p_location_id AND component_id = p_item_id;
        UPDATE staging.location_components SET current_quantity = current_quantity + p_quantity_change WHERE location_component_id = location_item_id;
        INSERT INTO staging.component_transactions (location_component_id, quantity_servings_changed, transaction_type_id, notes)
        VALUES (location_item_id, p_quantity_change, p_transaction_type_id, p_notes) RETURNING id INTO transaction_id;
    END IF;
    
    RETURN transaction_id;
END;
$$;


ALTER FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."queue_user_vector"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  insert into staging.vector_generation_queue(entity_type, entity_id)
  values ('user', new.customer_id)
  on conflict do nothing;   -- avoid duplicates
  return new;
end $$;


ALTER FUNCTION "staging"."queue_user_vector"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    item_record RECORD;
BEGIN
    UPDATE staging.supplier_orders SET status_id = (SELECT id FROM staging.order_statuses WHERE status_name = 'Received') WHERE id = p_supplier_order_id;

    FOR item_record IN 
        SELECT ingredient_id, (grams_per_package * quantity) as total_grams
        FROM staging.supplier_order_items 
        WHERE order_id = p_supplier_order_id
    LOOP
        PERFORM staging.inventory_transaction(
            p_location_id, 
            item_record.ingredient_id, 
            'ingredient', 
            item_record.total_grams,
            (SELECT id FROM staging.component_types WHERE type_name = 'Stock Received'),
            'Received from supplier order ' || p_supplier_order_id
        );
    END LOOP;
END;
$$;


ALTER FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."search_item_similarity"("p_user_vector" "public"."vector", "p_item_id" bigint) RETURNS TABLE("item_id" bigint, "similarity_score" double precision)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        fv.item_id,
        (1 - (p_user_vector <=> fv.flavor_vector))::FLOAT AS similarity_score
    FROM staging.item_flavor_vectors fv
    WHERE fv.item_id = p_item_id;
END;
$$;


ALTER FUNCTION "staging"."search_item_similarity"("p_user_vector" "public"."vector", "p_item_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."touch_ingredient_metadata"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at := now();
  return new;
end $$;


ALTER FUNCTION "staging"."touch_ingredient_metadata"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."touch_ingredient_vectors"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
   new.updated_at := now();
   return new;
end $$;


ALTER FUNCTION "staging"."touch_ingredient_vectors"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."update_component"("p_component_id" integer, "p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_current_quantity" numeric, "p_low_threshold" numeric) RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    ingredient_record JSONB;
    v_exists INT;
BEGIN
    -- Check if the component exists
    SELECT COUNT(*) INTO v_exists
    FROM staging.components
    WHERE id = p_component_id;

    IF v_exists = 0 THEN
        RAISE EXCEPTION 'Component ID % does not exist', p_component_id;
    END IF;

    -- 1. update component
    UPDATE staging.components
    SET
        name = COALESCE(p_component_data->>'name', name),
        franchise_id = COALESCE((p_component_data->>'franchise_id')::INT, franchise_id),
        component_type_id = COALESCE((p_component_data->>'component_type_id')::INT, component_type_id),
        serving_weight = COALESCE((p_component_data->>'serving_weight')::NUMERIC, serving_weight),
        in_container = p_is_stored_in_container
    WHERE id = p_component_id;

    -- 2. update ingredients
    DELETE FROM staging.component_ingredients WHERE component_id = p_component_id;

    FOR ingredient_record IN SELECT * FROM jsonb_array_elements(p_ingredients_data)
    LOOP
        INSERT INTO staging.component_ingredients
            (component_id, ingredient_id, grams_per_serving)
        VALUES (
            p_component_id,
            (ingredient_record->>'ingredient_id')::INT,
            (ingredient_record->>'grams_per_serving')::NUMERIC
        );
    END LOOP;

    -- 3. update container (if stored in container)
    DELETE FROM staging.component_containers WHERE component_id = p_component_id;

    IF p_is_stored_in_container THEN
        INSERT INTO staging.component_containers
            (component_id, container_id, servings_per_container)
        VALUES (
            p_component_id,
            (p_component_data->>'container_id')::INT,
            p_quantity_per_container
        );
    END IF;

    -- 4. upsert into location_components
    DELETE FROM staging.location_components
    WHERE component_id = p_component_id AND location_id = p_location_id;

    INSERT INTO staging.location_components (
        location_id, component_id, current_quantity_grams, low_threshold
    )
    VALUES (
        p_location_id,
        p_component_id,
        p_current_quantity,
        p_low_threshold
    );

    RETURN p_component_id;
END;
$$;


ALTER FUNCTION "staging"."update_component"("p_component_id" integer, "p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_current_quantity" numeric, "p_low_threshold" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."update_ingredient"("p_ingredient_id" integer, "p_ingredient_data" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$DECLARE
BEGIN
    -- Update staging.ingredients table
    UPDATE staging.ingredients
    SET
        franchise_id = COALESCE((p_ingredient_data->>'franchise_id')::INT, franchise_id),
        zorgo_ingredient_id = COALESCE((p_ingredient_data->>'zorgo_ingredient_id')::INT, zorgo_ingredient_id),
        is_processed = COALESCE((p_ingredient_data->>'is_processed')::BOOLEAN, is_processed)
    WHERE id = p_ingredient_id;

    -- Update constituents if provided in p_ingredient_data
    IF p_ingredient_data->'constituents' IS NOT NULL THEN
        DELETE FROM staging.ingredient_constituents WHERE processed_ingredient_id = p_ingredient_id;
        INSERT INTO staging.ingredient_constituents (processed_ingredient_id, constituent_ingredient_id, percentage)
        SELECT
            p_ingredient_id,
            (value->>'constituent_ingredient_id')::INT,
            (value->>'percentage')::DECIMAL
        FROM jsonb_array_elements(p_ingredient_data->'constituents');
    END IF;

    -- Check and update location-related information if present in p_ingredient_data
    IF p_ingredient_data->'location' IS NOT NULL THEN
        UPDATE staging.location_ingredients
        SET
            current_quantity = COALESCE((p_ingredient_data->'location'->>'current_quantity')::NUMERIC, current_quantity),
            low_threshold = COALESCE((p_ingredient_data->'location'->>'low_threshold')::NUMERIC, low_threshold),
            price_per_unit = COALESCE((p_ingredient_data->'location'->>'price_per_unit')::NUMERIC, price_per_unit),
            notes = COALESCE((p_ingredient_data->'location'->>'notes')::TEXT, notes)
        WHERE ingredient_id = p_ingredient_id
          AND location_id = (p_ingredient_data->'location'->>'location_id')::INTEGER;
    END IF;

END;$$;


ALTER FUNCTION "staging"."update_ingredient"("p_ingredient_id" integer, "p_ingredient_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."update_item"("p_base_item_id" integer, "p_item_data" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    -- For atomicity, it's best to delete all child records and recreate them from p_item_data.
    
    -- Delete old rules and options
    DELETE FROM staging.item_rule_options WHERE rule_id IN (SELECT rule_id FROM staging.item_rules WHERE item_id = p_base_item_id);
    DELETE FROM staging.item_rules WHERE item_id = p_base_item_id;
    
    -- Delete old bundles
    DELETE FROM staging.bundled_items WHERE bundled_item_id = p_base_item_id;

    -- Delete old components and variants
    DELETE FROM staging.item_components WHERE item_id IN (SELECT item_id FROM staging.items WHERE base_item_id = p_base_item_id);
    DELETE FROM staging.items WHERE base_item_id = p_base_item_id;

    -- Update the base_item itself
    UPDATE staging.base_items
    SET
        name = p_item_data->>'name',
        franchise_id = (p_item_data->>'franchise_id')::INT,
        category_id = (p_item_data->>'category_id')::INT,
        status_id = (p_item_data->>'status_id')::SMALLINT
    WHERE base_item_id = p_base_item_id;

    -- Re-create the item's children using the create_items logic (adapted for a single item)
    PERFORM staging.create_items(jsonb_build_array(p_item_data));

END;
$$;


ALTER FUNCTION "staging"."update_item"("p_base_item_id" integer, "p_item_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."update_meta_vector_trigger_function"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  UPDATE staging.ingredient_vectors
     SET meta_vector = public.calculate_meta_vector(
                          NEW.like_count,
                          NEW.dislike_count,
                          NEW.order_count),
         updated_at  = NOW()
   WHERE ingredient_name = NEW.ingredient_name;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "staging"."update_meta_vector_trigger_function"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."update_supplier"("p_supplier_data" "jsonb") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$BEGIN
    UPDATE staging.suppliers
    SET
        name = p_supplier_data->>'name',
        email = p_supplier_data->>'email',
        phone_number = p_supplier_data->>'phone_number',
        location = p_supplier_data->>'location',
        categories = string_to_array(p_supplier_data->>'categories', ','),
        location_id = (p_supplier_data->>'location_id')::INT,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = (p_supplier_data->>'id')::INT;
    
    RETURN (p_supplier_data->>'id')::INT;
END;$$;


ALTER FUNCTION "staging"."update_supplier"("p_supplier_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


ALTER FUNCTION "staging"."update_updated_at_column"() OWNER TO "postgres";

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



CREATE TABLE IF NOT EXISTS "staging"."base_items" (
    "base_item_id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "status_id" bigint,
    "category_id" bigint
);


ALTER TABLE "staging"."base_items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."base_items_base_item_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."base_items_base_item_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."base_items_base_item_id_seq" OWNED BY "staging"."base_items"."base_item_id";



CREATE TABLE IF NOT EXISTS "staging"."bundled_items" (
    "bundled_item_id" integer NOT NULL,
    "included_item_id" integer NOT NULL,
    "quantity" smallint NOT NULL
);


ALTER TABLE "staging"."bundled_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."categories" (
    "category_id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "name" "text"
);


ALTER TABLE "staging"."categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_categories" (
    "category_id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "is_edible" boolean NOT NULL
);


ALTER TABLE "staging"."ingredient_categories" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."categories_category_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."categories_category_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."categories_category_id_seq" OWNED BY "staging"."ingredient_categories"."category_id";



ALTER TABLE "staging"."categories" ALTER COLUMN "category_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."categories_category_id_seq1"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."component_containers" (
    "component_id" integer NOT NULL,
    "container_id" bigint NOT NULL,
    "servings_per_container" numeric(10,2) NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "staging"."component_containers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."component_ingredients" (
    "component_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "grams_per_serving" numeric(10,2) NOT NULL
);


ALTER TABLE "staging"."component_ingredients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."component_transactions" (
    "id" integer NOT NULL,
    "location_component_id" integer NOT NULL,
    "quantity_servings_changed" numeric(10,2) NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "staging"."component_transactions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."component_transactions_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."component_transactions_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."component_transactions_id_seq" OWNED BY "staging"."component_transactions"."id";



CREATE TABLE IF NOT EXISTS "staging"."component_types" (
    "id" integer NOT NULL,
    "type_name" character varying(50) NOT NULL
);


ALTER TABLE "staging"."component_types" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."component_types_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."component_types_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."component_types_id_seq" OWNED BY "staging"."component_types"."id";



CREATE TABLE IF NOT EXISTS "staging"."components" (
    "id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "component_type_id" integer NOT NULL,
    "serving_weight" numeric NOT NULL,
    "in_container" boolean NOT NULL
);


ALTER TABLE "staging"."components" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."components_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."components_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."components_id_seq" OWNED BY "staging"."components"."id";



CREATE TABLE IF NOT EXISTS "staging"."container_types" (
    "id" integer NOT NULL,
    "type_name" character varying
);


ALTER TABLE "staging"."container_types" OWNER TO "postgres";


ALTER TABLE "staging"."container_types" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."container_types_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."containers" (
    "id" bigint NOT NULL,
    "location_id" integer,
    "name" character varying,
    "notes" "text",
    "weight_grams" bigint,
    "container_type_id" integer NOT NULL
);


ALTER TABLE "staging"."containers" OWNER TO "postgres";


ALTER TABLE "staging"."containers" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."containers_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."contextual_update_queue" (
    "id" bigint NOT NULL,
    "user_id" "uuid" NOT NULL,
    "item_id" integer NOT NULL,
    "interaction_context" "jsonb" NOT NULL,
    "liked" boolean NOT NULL,
    "enqueued_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "staging"."contextual_update_queue" OWNER TO "postgres";


ALTER TABLE "staging"."contextual_update_queue" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."contextual_update_queue_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."customers" (
    "customer_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "email" "text",
    "phone_number" bigint
);


ALTER TABLE "staging"."customers" OWNER TO "postgres";


ALTER TABLE "staging"."customers" ALTER COLUMN "customer_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."customers_customer_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."dashboard_layouts" (
    "id" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "layout_config" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL
);


ALTER TABLE "staging"."dashboard_layouts" OWNER TO "postgres";


ALTER TABLE "staging"."dashboard_layouts" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."dashboard_layouts_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."dashboard_widgets" (
    "id" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "width" integer NOT NULL,
    "height" integer NOT NULL,
    "component_key" "text" NOT NULL,
    "default_config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "staging"."dashboard_widgets" OWNER TO "postgres";


ALTER TABLE "staging"."dashboard_widgets" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."dashboard_widgets_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."employee_role_assignments" (
    "assignment_id" bigint NOT NULL,
    "employee_id" bigint NOT NULL,
    "role_id" smallint NOT NULL,
    "is_primary" boolean NOT NULL,
    "notes" "text"
);


ALTER TABLE "staging"."employee_role_assignments" OWNER TO "postgres";


ALTER TABLE "staging"."employee_role_assignments" ALTER COLUMN "assignment_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."employee_role_assignments_assignment_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."employee_roles" (
    "role_id" smallint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "role_name" "text" NOT NULL
);


ALTER TABLE "staging"."employee_roles" OWNER TO "postgres";


ALTER TABLE "staging"."employee_roles" ALTER COLUMN "role_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."employee_roles_role_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."employee_shifts" (
    "employee_shift_id" bigint NOT NULL,
    "employee_id" bigint NOT NULL,
    "shift_id" bigint,
    "shift_status_id" smallint,
    "is_active" boolean NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone
);


ALTER TABLE "staging"."employee_shifts" OWNER TO "postgres";


ALTER TABLE "staging"."employee_shifts" ALTER COLUMN "employee_shift_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."employee_shifts_employee_shift_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."employees" (
    "employee_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "phone_number" bigint,
    "location_id" integer NOT NULL,
    "pin" smallint,
    "user_id" "uuid",
    "display_name" "text",
    "pay_rate" smallint
);


ALTER TABLE "staging"."employees" OWNER TO "postgres";


ALTER TABLE "staging"."employees" ALTER COLUMN "employee_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."employees_employee_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."franchises" (
    "franchise_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "manager_id" "uuid"
);


ALTER TABLE "staging"."franchises" OWNER TO "postgres";


ALTER TABLE "staging"."franchises" ALTER COLUMN "franchise_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."franchise_franchise_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE OR REPLACE VIEW "staging"."franchise_order_details_view" AS
 SELECT NULL::bigint AS "order_id",
    NULL::timestamp with time zone AS "time_placed",
    NULL::bigint AS "location_id",
    NULL::"text" AS "location_name",
    NULL::bigint AS "franchise_id",
    NULL::"text" AS "franchise_name",
    NULL::bigint AS "item_id",
    NULL::"text" AS "item_name",
    NULL::numeric AS "item_total_value";


ALTER TABLE "staging"."franchise_order_details_view" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_constituents" (
    "processed_ingredient_id" integer NOT NULL,
    "constituent_ingredient_id" integer NOT NULL,
    "percentage" numeric(5,2) NOT NULL,
    CONSTRAINT "ingredient_constituents_percentage_check" CHECK ((("percentage" > (0)::numeric) AND ("percentage" <= (100)::numeric)))
);


ALTER TABLE "staging"."ingredient_constituents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_metadata" (
    "ingredient_name" "text" NOT NULL,
    "popularity_score" double precision DEFAULT 0.0 NOT NULL,
    "order_count" bigint DEFAULT 0 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "ingredient_id" bigint,
    "price_score" double precision,
    "health_score" double precision,
    "supply_level" double precision,
    "recent_trend" double precision,
    "seasonality_score" double precision,
    "cog_score" double precision,
    "allergy_flag" smallint,
    "vegan_flag" smallint,
    "carbon_intensity" double precision,
    "avg_prep_time" double precision,
    "wastage_rate" double precision,
    "gluten_free_flag" real,
    "like_count" integer DEFAULT 0,
    "dislike_count" integer DEFAULT 0,
    "likes_count" integer GENERATED ALWAYS AS ("like_count") STORED,
    "dislikes_count" integer GENERATED ALWAYS AS ("dislike_count") STORED
);


ALTER TABLE "staging"."ingredient_metadata" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_transactions" (
    "inventory_transaction_id" bigint NOT NULL,
    "ingredient_id" integer NOT NULL,
    "quantity_grams_change" numeric NOT NULL,
    "notes" "text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "staging"."ingredient_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_vectors" (
    "ingredient_name" "text" NOT NULL,
    "semantic_vector" "public"."vector"(16) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "contextual_vector" "public"."vector"(16) DEFAULT '[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]'::"public"."vector" NOT NULL,
    "bio_vector" "public"."vector"(16),
    "ingredient_id" bigint,
    "meta_vector" "public"."vector"(16),
    "updated_at" timestamp with time zone
);


ALTER TABLE "staging"."ingredient_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredients" (
    "id" integer NOT NULL,
    "franchise_id" bigint NOT NULL,
    "zorgo_ingredient_id" integer NOT NULL,
    "is_processed" boolean NOT NULL
);


ALTER TABLE "staging"."ingredients" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."ingredients_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."ingredients_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."ingredients_id_seq" OWNED BY "staging"."ingredients"."id";



CREATE TABLE IF NOT EXISTS "staging"."inventory_transaction_types" (
    "transaction_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."inventory_transaction_types" OWNER TO "postgres";


ALTER TABLE "staging"."inventory_transaction_types" ALTER COLUMN "transaction_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."inventory_transaction_types_transaction_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."inventory_transactions" (
    "id" integer NOT NULL,
    "location_ingredient_id" integer NOT NULL,
    "quantity_grams_change" numeric(10,2) NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "transaction_type_id" bigint
);


ALTER TABLE "staging"."inventory_transactions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."inventory_transactions_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."inventory_transactions_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."inventory_transactions_id_seq" OWNED BY "staging"."inventory_transactions"."id";



ALTER TABLE "staging"."ingredient_transactions" ALTER COLUMN "inventory_transaction_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."inventory_transactions_inventory_transaction_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."item_components" (
    "item_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "servings_per_item" numeric(10,2) NOT NULL
);


ALTER TABLE "staging"."item_components" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."item_flavor_vectors" (
    "item_id" bigint NOT NULL,
    "flavor_vector" "public"."vector"(64) NOT NULL,
    "bio_profile" "public"."vector"(16),
    "semantic_profile" "public"."vector"(16),
    "meta_profile" "public"."vector"(16),
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "franchise_id" bigint,
    "contextual_profile" "public"."vector"(16) DEFAULT '[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]'::"public"."vector" NOT NULL
);


ALTER TABLE "staging"."item_flavor_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."item_rule_options" (
    "option_id" integer NOT NULL,
    "rule_id" integer,
    "component_id" integer NOT NULL,
    "upcharge_price" integer
);


ALTER TABLE "staging"."item_rule_options" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."item_rule_options_option_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."item_rule_options_option_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."item_rule_options_option_id_seq" OWNED BY "staging"."item_rule_options"."option_id";



CREATE TABLE IF NOT EXISTS "staging"."item_rules" (
    "rule_id" integer NOT NULL,
    "category_id" bigint,
    "item_id" integer,
    "group_name" "text" NOT NULL,
    "min_selection" smallint NOT NULL,
    "max_selection" smallint NOT NULL,
    "included_quantity" smallint NOT NULL
);


ALTER TABLE "staging"."item_rules" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."item_rules_rule_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."item_rules_rule_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."item_rules_rule_id_seq" OWNED BY "staging"."item_rules"."rule_id";



CREATE TABLE IF NOT EXISTS "staging"."item_statuses" (
    "status_id" bigint NOT NULL,
    "status" "text" NOT NULL
);


ALTER TABLE "staging"."item_statuses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."items" (
    "item_id" integer NOT NULL,
    "base_item_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "price" integer,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "status_id" bigint
);


ALTER TABLE "staging"."items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."items_item_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."items_item_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."items_item_id_seq" OWNED BY "staging"."items"."item_id";



CREATE TABLE IF NOT EXISTS "staging"."location_components" (
    "location_component_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "current_quantity_grams" bigint,
    "low_threshold" bigint
);


ALTER TABLE "staging"."location_components" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."location_components_location_component_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."location_components_location_component_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."location_components_location_component_id_seq" OWNED BY "staging"."location_components"."location_component_id";



CREATE TABLE IF NOT EXISTS "staging"."location_ingredients" (
    "location_ingredient_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "current_quantity" numeric NOT NULL,
    "low_threshold" numeric(10,2) DEFAULT 0.00 NOT NULL
);


ALTER TABLE "staging"."location_ingredients" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."location_ingredients_location_ingredient_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."location_ingredients_location_ingredient_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" OWNED BY "staging"."location_ingredients"."location_ingredient_id";



CREATE TABLE IF NOT EXISTS "staging"."locations" (
    "location_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "address" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "franchise_id" bigint,
    "stripe_account_id" "text",
    "user_id" "uuid",
    "stripe_location_id" "text"
);


ALTER TABLE "staging"."locations" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."locations_location_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."locations_location_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."locations_location_id_seq" OWNED BY "staging"."locations"."location_id";



CREATE TABLE IF NOT EXISTS "staging"."order_item_details" (
    "detail_id" integer NOT NULL,
    "order_item_id" bigint NOT NULL,
    "component_id" integer,
    "quantity_servings" smallint,
    "price_per_serving_at_order" smallint,
    "is_base_component" boolean,
    "upcharge_at_order" integer
);


ALTER TABLE "staging"."order_item_details" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."order_item_details_order_component_modification_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."order_item_details_order_component_modification_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" OWNED BY "staging"."order_item_details"."detail_id";



CREATE TABLE IF NOT EXISTS "staging"."order_items" (
    "order_item_id" integer NOT NULL,
    "order_id" integer NOT NULL,
    "item_id" integer NOT NULL,
    "quantity" smallint,
    "price_at_order" integer,
    "comments" "text"
);


ALTER TABLE "staging"."order_items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."order_items_order_item_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."order_items_order_item_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."order_items_order_item_id_seq" OWNED BY "staging"."order_items"."order_item_id";



CREATE TABLE IF NOT EXISTS "staging"."order_methods" (
    "method_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."order_methods" OWNER TO "postgres";


ALTER TABLE "staging"."order_methods" ALTER COLUMN "method_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."order_methods_method_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."order_statuses" (
    "id" integer NOT NULL,
    "status_name" character varying(50) NOT NULL
);


ALTER TABLE "staging"."order_statuses" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."order_statuses_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."order_statuses_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."order_statuses_id_seq" OWNED BY "staging"."order_statuses"."id";



CREATE TABLE IF NOT EXISTS "staging"."order_types" (
    "order_type_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."order_types" OWNER TO "postgres";


ALTER TABLE "staging"."order_types" ALTER COLUMN "order_type_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."order_types_order_type_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."orders" (
    "order_id" integer NOT NULL,
    "customer_id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "order_type_id" bigint,
    "order_method" bigint,
    "time_placed" timestamp with time zone,
    "time_requested" timestamp with time zone,
    "order_status" integer
);


ALTER TABLE "staging"."orders" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."orders_order_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."orders_order_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."orders_order_id_seq" OWNED BY "staging"."orders"."order_id";



CREATE TABLE IF NOT EXISTS "staging"."print_jobs" (
    "print_job_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "template_id" integer,
    "payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "status" character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "print_jobs_status_check" CHECK ((("status")::"text" = ANY ((ARRAY['pending'::character varying, 'sent'::character varying, 'confirmed_print'::character varying, 'failed'::character varying])::"text"[])))
);


ALTER TABLE "staging"."print_jobs" OWNER TO "postgres";


COMMENT ON TABLE "staging"."print_jobs" IS 'Manages the queue and status of print requests for all printers.';



COMMENT ON COLUMN "staging"."print_jobs"."payload" IS 'The live data for the print job (e.g., order items, totals) to be merged with the template.';



COMMENT ON COLUMN "staging"."print_jobs"."status" IS 'The current status of the print job queue.';



CREATE SEQUENCE IF NOT EXISTS "staging"."print_jobs_print_job_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."print_jobs_print_job_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."print_jobs_print_job_id_seq" OWNED BY "staging"."print_jobs"."print_job_id";



CREATE TABLE IF NOT EXISTS "staging"."promotion_types" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."promotion_types" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."promotions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."promotions_id_seq" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."promotions" (
    "id" bigint DEFAULT "nextval"('"staging"."promotions_id_seq"'::"regclass") NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "discount_value" double precision NOT NULL,
    "promotion_type_id" bigint NOT NULL,
    "franchise_id" integer,
    "location_id" integer,
    "customer_group_id" integer,
    "is_automatic" boolean DEFAULT false NOT NULL,
    "promo_code" "text",
    "start_date" timestamp with time zone,
    "end_date" timestamp with time zone,
    "schedule_details_json" "jsonb",
    "min_purchase_amount" double precision,
    "min_purchase_quantity" integer,
    "discount_target_type" "text" NOT NULL,
    "discount_target_ids" integer[],
    "is_active" boolean DEFAULT true NOT NULL,
    "max_purchase_amount" double precision,
    CONSTRAINT "positive_discount_value" CHECK (("discount_value" >= (0)::double precision)),
    CONSTRAINT "promo_code_logic" CHECK ((("is_automatic" AND ("promo_code" IS NULL)) OR ((NOT "is_automatic") AND ("promo_code" IS NOT NULL))))
);


ALTER TABLE "staging"."promotions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."receipt_components" (
    "component_id" integer NOT NULL,
    "component_type" character varying(50) NOT NULL,
    "name" character varying(255) NOT NULL,
    "default_properties" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "staging"."receipt_components" OWNER TO "postgres";


COMMENT ON TABLE "staging"."receipt_components" IS 'Global library of available receipt component types (e.g., Logo, Item List, QR Code).';



COMMENT ON COLUMN "staging"."receipt_components"."component_type" IS 'A machine-readable type used by the UI to know how to render the component.';



COMMENT ON COLUMN "staging"."receipt_components"."default_properties" IS 'A JSON object containing the component''s default blueprint of properties.';



CREATE SEQUENCE IF NOT EXISTS "staging"."receipt_components_component_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."receipt_components_component_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."receipt_components_component_id_seq" OWNED BY "staging"."receipt_components"."component_id";



CREATE TABLE IF NOT EXISTS "staging"."receipt_layout" (
    "layout_id" integer NOT NULL,
    "template_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "properties" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "staging"."receipt_layout" OWNER TO "postgres";


COMMENT ON TABLE "staging"."receipt_layout" IS 'The core table that arranges components on templates and stores their custom properties.';



COMMENT ON COLUMN "staging"."receipt_layout"."display_order" IS 'Controls the vertical stacking order of the component on the receipt.';



COMMENT ON COLUMN "staging"."receipt_layout"."properties" IS 'The customization engine. A JSON object holding all instance-specific data that overrides component defaults.';



CREATE SEQUENCE IF NOT EXISTS "staging"."receipt_layout_layout_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."receipt_layout_layout_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."receipt_layout_layout_id_seq" OWNED BY "staging"."receipt_layout"."layout_id";



CREATE TABLE IF NOT EXISTS "staging"."receipt_templates" (
    "template_id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "purpose" character varying(50) NOT NULL,
    "template_name" character varying(255) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "staging"."receipt_templates" OWNER TO "postgres";


COMMENT ON TABLE "staging"."receipt_templates" IS 'Defines high-level receipt designs (e.g., Customer Sale, Kitchen Order).';



COMMENT ON COLUMN "staging"."receipt_templates"."purpose" IS 'Machine-readable context (e.g., CUSTOMER_SALE) used by the POS to automatically select the correct template.';



CREATE SEQUENCE IF NOT EXISTS "staging"."receipt_templates_template_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."receipt_templates_template_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."receipt_templates_template_id_seq" OWNED BY "staging"."receipt_templates"."template_id";



CREATE TABLE IF NOT EXISTS "staging"."recommendation_computation_queue" (
    "id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "enqueued_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "customer_id" bigint
);


ALTER TABLE "staging"."recommendation_computation_queue" OWNER TO "postgres";


ALTER TABLE "staging"."recommendation_computation_queue" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."recommendation_computation_queue_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."work_periods" (
    "work_period_id" bigint NOT NULL,
    "start_date" timestamp with time zone NOT NULL,
    "end_date" timestamp with time zone,
    "location_id" smallint,
    "is_published" boolean
);


ALTER TABLE "staging"."work_periods" OWNER TO "postgres";


ALTER TABLE "staging"."work_periods" ALTER COLUMN "work_period_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."shift_blocks_block_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."shift_statuses" (
    "shift_status_id" smallint NOT NULL,
    "status_name" "text" NOT NULL,
    "is_absent" boolean,
    "is_payable" boolean
);


ALTER TABLE "staging"."shift_statuses" OWNER TO "postgres";


ALTER TABLE "staging"."shift_statuses" ALTER COLUMN "shift_status_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."shift_statuses_shift_status_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."shifts" (
    "shift_id" bigint NOT NULL,
    "work_period_id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "start_time" timestamp with time zone NOT NULL,
    "end_time" timestamp with time zone NOT NULL,
    "role_id" smallint NOT NULL,
    "is_published" boolean NOT NULL,
    "notes" "text"
);


ALTER TABLE "staging"."shifts" OWNER TO "postgres";


ALTER TABLE "staging"."shifts" ALTER COLUMN "shift_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."shifts_shift_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."spatial_ref_sys" (
    "srid" integer NOT NULL,
    "auth_name" character varying(256),
    "auth_srid" integer,
    "srtext" character varying(2048),
    "proj4text" character varying(2048),
    CONSTRAINT "spatial_ref_sys_srid_check" CHECK ((("srid" > 0) AND ("srid" <= 998999)))
);


ALTER TABLE "staging"."spatial_ref_sys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."supplier_order_items" (
    "id" integer NOT NULL,
    "order_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "grams_per_package" integer NOT NULL,
    "price_per_package" integer NOT NULL,
    "quantity" integer
);


ALTER TABLE "staging"."supplier_order_items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."supplier_order_items_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."supplier_order_items_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."supplier_order_items_id_seq" OWNED BY "staging"."supplier_order_items"."id";



CREATE TABLE IF NOT EXISTS "staging"."supplier_order_statuses" (
    "order_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."supplier_order_statuses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."supplier_orders" (
    "id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "supplier_id" integer NOT NULL,
    "status_id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "staging"."supplier_orders" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."supplier_orders_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."supplier_orders_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."supplier_orders_id_seq" OWNED BY "staging"."supplier_orders"."id";



ALTER TABLE "staging"."supplier_order_statuses" ALTER COLUMN "order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."supplier_status_supplier_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."suppliers" (
    "id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "email" character varying(255),
    "phone_number" character varying(50),
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "categories" "text"[] NOT NULL,
    "location" "text" NOT NULL
);


ALTER TABLE "staging"."suppliers" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."suppliers_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."suppliers_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."suppliers_id_seq" OWNED BY "staging"."suppliers"."id";



CREATE TABLE IF NOT EXISTS "staging"."temporary_orders" (
    "cart" "jsonb" NOT NULL,
    "time_created" timestamp with time zone DEFAULT "now"(),
    "time_requested" integer,
    "location_id" integer,
    "temporary_order_id" integer NOT NULL,
    "promotion_id" bigint,
    "first_name" "text",
    "last_name" "text",
    "phone" "text",
    "email" "text"
);


ALTER TABLE "staging"."temporary_orders" OWNER TO "postgres";


COMMENT ON COLUMN "staging"."temporary_orders"."time_requested" IS 'the time is measured in minutes after the temporary order is created';



ALTER TABLE "staging"."temporary_orders" ALTER COLUMN "temporary_order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."temporary_orders_temporary_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    MAXVALUE 2147483647
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."user_interactions" (
    "id" bigint NOT NULL,
    "user_id" "text" NOT NULL,
    "item_id" integer NOT NULL,
    "customer_id" bigint,
    "interaction_type" "text" NOT NULL,
    "quantity" integer DEFAULT 1,
    "context" "text",
    "rating" double precision,
    "vector_weight" double precision DEFAULT 1.0,
    "interaction_timestamp" timestamp without time zone DEFAULT "now"(),
    "created_at" timestamp without time zone DEFAULT "now"(),
    "cloud_id" bigint
);


ALTER TABLE "staging"."user_interactions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."user_interactions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."user_interactions_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."user_interactions_id_seq" OWNED BY "staging"."user_interactions"."id";



CREATE TABLE IF NOT EXISTS "staging"."user_settings" (
    "id" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "staging"."user_settings" OWNER TO "postgres";


ALTER TABLE "staging"."user_settings" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."user_settings_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."user_taste_clouds" (
    "cloud_id" bigint NOT NULL,
    "centroid" "public"."vector"(64) NOT NULL,
    "interaction_ct" integer DEFAULT 0,
    "label" "text" DEFAULT 'auto'::"text",
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"(),
    "customer_id" bigint
);


ALTER TABLE "staging"."user_taste_clouds" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."user_taste_clouds_cloud_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."user_taste_clouds_cloud_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" OWNED BY "staging"."user_taste_clouds"."cloud_id";



CREATE TABLE IF NOT EXISTS "staging"."user_taste_personalities" (
    "id" bigint NOT NULL,
    "personality_name" "text" NOT NULL,
    "centroid_vector" "public"."vector"(64) NOT NULL,
    "description" "text",
    "molecular_bias" "public"."vector"(16),
    "semantic_bias" "public"."vector"(16),
    "contextual_bias" "public"."vector"(16),
    "user_count" integer DEFAULT 0,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"()
);


ALTER TABLE "staging"."user_taste_personalities" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."user_taste_personalities_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."user_taste_personalities_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."user_taste_personalities_id_seq" OWNED BY "staging"."user_taste_personalities"."id";



CREATE TABLE IF NOT EXISTS "staging"."user_taste_vectors" (
    "taste_vector" "public"."vector"(64) NOT NULL,
    "bio_taste" "public"."vector"(16),
    "semantic_taste" "public"."vector"(16),
    "meta_taste" "public"."vector"(16),
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "contextual_taste" "public"."vector"(16) DEFAULT '[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]'::"public"."vector" NOT NULL,
    "customer_id" bigint NOT NULL
);


ALTER TABLE "staging"."user_taste_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."vector_generation_queue" (
    "entity_id" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "enqueued_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "staging"."vector_generation_queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."vector_similarity_cache" (
    "id" bigint NOT NULL,
    "user_id" "text" NOT NULL,
    "item_id" integer NOT NULL,
    "molecular_similarity" double precision,
    "semantic_similarity" double precision,
    "contextual_similarity" double precision,
    "unified_similarity" double precision,
    "context_hash" "text" DEFAULT 'default'::"text",
    "computed_at" timestamp without time zone DEFAULT "now"(),
    "expires_at" timestamp without time zone DEFAULT ("now"() + '00:30:00'::interval)
);


ALTER TABLE "staging"."vector_similarity_cache" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."vector_similarity_cache_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."vector_similarity_cache_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."vector_similarity_cache_id_seq" OWNED BY "staging"."vector_similarity_cache"."id";



CREATE TABLE IF NOT EXISTS "staging"."zorgo_ingredients" (
    "id" integer NOT NULL,
    "name" character varying(255) NOT NULL
);


ALTER TABLE "staging"."zorgo_ingredients" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."zorgo_ingredients_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."zorgo_ingredients_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."zorgo_ingredients_id_seq" OWNED BY "staging"."zorgo_ingredients"."id";



ALTER TABLE ONLY "staging"."base_items" ALTER COLUMN "base_item_id" SET DEFAULT "nextval"('"staging"."base_items_base_item_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."component_transactions" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."component_transactions_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."component_types" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."component_types_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."components" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."components_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."ingredient_categories" ALTER COLUMN "category_id" SET DEFAULT "nextval"('"staging"."categories_category_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."ingredients" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."ingredients_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."inventory_transactions" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."inventory_transactions_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."item_rule_options" ALTER COLUMN "option_id" SET DEFAULT "nextval"('"staging"."item_rule_options_option_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."item_rules" ALTER COLUMN "rule_id" SET DEFAULT "nextval"('"staging"."item_rules_rule_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."items" ALTER COLUMN "item_id" SET DEFAULT "nextval"('"staging"."items_item_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."location_components" ALTER COLUMN "location_component_id" SET DEFAULT "nextval"('"staging"."location_components_location_component_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."location_ingredients" ALTER COLUMN "location_ingredient_id" SET DEFAULT "nextval"('"staging"."location_ingredients_location_ingredient_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."locations" ALTER COLUMN "location_id" SET DEFAULT "nextval"('"staging"."locations_location_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."order_item_details" ALTER COLUMN "detail_id" SET DEFAULT "nextval"('"staging"."order_item_details_order_component_modification_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."order_items" ALTER COLUMN "order_item_id" SET DEFAULT "nextval"('"staging"."order_items_order_item_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."order_statuses" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."order_statuses_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."orders" ALTER COLUMN "order_id" SET DEFAULT "nextval"('"staging"."orders_order_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."print_jobs" ALTER COLUMN "print_job_id" SET DEFAULT "nextval"('"staging"."print_jobs_print_job_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."receipt_components" ALTER COLUMN "component_id" SET DEFAULT "nextval"('"staging"."receipt_components_component_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."receipt_layout" ALTER COLUMN "layout_id" SET DEFAULT "nextval"('"staging"."receipt_layout_layout_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."receipt_templates" ALTER COLUMN "template_id" SET DEFAULT "nextval"('"staging"."receipt_templates_template_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."supplier_order_items" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."supplier_order_items_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."supplier_orders" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."supplier_orders_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."suppliers" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."suppliers_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."user_interactions" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."user_interactions_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."user_taste_clouds" ALTER COLUMN "cloud_id" SET DEFAULT "nextval"('"staging"."user_taste_clouds_cloud_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."user_taste_personalities" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."user_taste_personalities_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."vector_similarity_cache" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."vector_similarity_cache_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."zorgo_ingredients" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."zorgo_ingredients_id_seq"'::"regclass");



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



ALTER TABLE ONLY "staging"."item_statuses"
    ADD CONSTRAINT "_status_item_pkey" PRIMARY KEY ("status_id");



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_pkey" PRIMARY KEY ("base_item_id");



ALTER TABLE ONLY "staging"."bundled_items"
    ADD CONSTRAINT "bundled_items_pkey" PRIMARY KEY ("bundled_item_id");



ALTER TABLE ONLY "staging"."categories"
    ADD CONSTRAINT "categories_category_id_key" UNIQUE ("category_id");



ALTER TABLE ONLY "staging"."ingredient_categories"
    ADD CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "staging"."categories"
    ADD CONSTRAINT "categories_pkey1" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "staging"."component_containers"
    ADD CONSTRAINT "component_containers_pkey" PRIMARY KEY ("component_id", "container_id");



ALTER TABLE ONLY "staging"."component_ingredients"
    ADD CONSTRAINT "component_ingredients_pkey" PRIMARY KEY ("component_id", "ingredient_id");



ALTER TABLE ONLY "staging"."component_transactions"
    ADD CONSTRAINT "component_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."component_types"
    ADD CONSTRAINT "component_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."component_types"
    ADD CONSTRAINT "component_types_type_name_key" UNIQUE ("type_name");



ALTER TABLE ONLY "staging"."components"
    ADD CONSTRAINT "components_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."container_types"
    ADD CONSTRAINT "container_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."containers"
    ADD CONSTRAINT "containers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."contextual_update_queue"
    ADD CONSTRAINT "contextual_update_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "staging"."dashboard_widgets"
    ADD CONSTRAINT "dashboard_widgets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."employee_role_assignments"
    ADD CONSTRAINT "employee_role_assignments_pkey" PRIMARY KEY ("assignment_id");



ALTER TABLE ONLY "staging"."employee_roles"
    ADD CONSTRAINT "employee_roles_pkey" PRIMARY KEY ("role_id");



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_employee_shift_id_key" UNIQUE ("employee_shift_id");



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_pkey" PRIMARY KEY ("employee_shift_id");



ALTER TABLE ONLY "staging"."employees"
    ADD CONSTRAINT "employees_employee_id_key" UNIQUE ("employee_id");



ALTER TABLE ONLY "staging"."employees"
    ADD CONSTRAINT "employees_pkey" PRIMARY KEY ("employee_id");



ALTER TABLE ONLY "staging"."franchises"
    ADD CONSTRAINT "franchise_pkey" PRIMARY KEY ("franchise_id");



ALTER TABLE ONLY "staging"."franchises"
    ADD CONSTRAINT "franchises_franchise_id_key" UNIQUE ("franchise_id");



ALTER TABLE ONLY "staging"."ingredient_constituents"
    ADD CONSTRAINT "ingredient_constituents_pkey" PRIMARY KEY ("processed_ingredient_id", "constituent_ingredient_id");



ALTER TABLE ONLY "staging"."ingredient_metadata"
    ADD CONSTRAINT "ingredient_metadata_pkey" PRIMARY KEY ("ingredient_name");



ALTER TABLE ONLY "staging"."ingredient_vectors"
    ADD CONSTRAINT "ingredient_vectors_pkey" PRIMARY KEY ("ingredient_name");



ALTER TABLE ONLY "staging"."ingredients"
    ADD CONSTRAINT "ingredients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."inventory_transaction_types"
    ADD CONSTRAINT "inventory_transaction_types_pkey" PRIMARY KEY ("transaction_id");



ALTER TABLE ONLY "staging"."ingredient_transactions"
    ADD CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("inventory_transaction_id");



ALTER TABLE ONLY "staging"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_pkey1" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."item_components"
    ADD CONSTRAINT "item_components_pkey" PRIMARY KEY ("item_id", "component_id");



ALTER TABLE ONLY "staging"."item_flavor_vectors"
    ADD CONSTRAINT "item_flavor_vectors_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "staging"."item_rule_options"
    ADD CONSTRAINT "item_rule_options_pkey" PRIMARY KEY ("option_id");



ALTER TABLE ONLY "staging"."item_rules"
    ADD CONSTRAINT "item_rules_pkey" PRIMARY KEY ("rule_id");



ALTER TABLE ONLY "staging"."items"
    ADD CONSTRAINT "items_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "staging"."location_components"
    ADD CONSTRAINT "location_components_pkey" PRIMARY KEY ("location_component_id");



ALTER TABLE ONLY "staging"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_pkey" PRIMARY KEY ("location_ingredient_id");



ALTER TABLE ONLY "staging"."locations"
    ADD CONSTRAINT "locations_pkey" PRIMARY KEY ("location_id");



ALTER TABLE ONLY "staging"."order_item_details"
    ADD CONSTRAINT "order_item_details_pkey" PRIMARY KEY ("detail_id");



ALTER TABLE ONLY "staging"."order_items"
    ADD CONSTRAINT "order_items_pkey" PRIMARY KEY ("order_item_id");



ALTER TABLE ONLY "staging"."order_methods"
    ADD CONSTRAINT "order_methods_pkey" PRIMARY KEY ("method_id");



ALTER TABLE ONLY "staging"."order_statuses"
    ADD CONSTRAINT "order_statuses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."order_statuses"
    ADD CONSTRAINT "order_statuses_status_name_key" UNIQUE ("status_name");



ALTER TABLE ONLY "staging"."order_types"
    ADD CONSTRAINT "order_types_pkey" PRIMARY KEY ("order_type_id");



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "staging"."print_jobs"
    ADD CONSTRAINT "print_jobs_pkey" PRIMARY KEY ("print_job_id");



ALTER TABLE ONLY "staging"."promotion_types"
    ADD CONSTRAINT "promotion_types_name_key" UNIQUE ("name");



ALTER TABLE ONLY "staging"."promotion_types"
    ADD CONSTRAINT "promotion_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."promotions"
    ADD CONSTRAINT "promotions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."promotions"
    ADD CONSTRAINT "promotions_promo_code_key" UNIQUE ("promo_code");



ALTER TABLE ONLY "staging"."receipt_components"
    ADD CONSTRAINT "receipt_components_component_type_key" UNIQUE ("component_type");



ALTER TABLE ONLY "staging"."receipt_components"
    ADD CONSTRAINT "receipt_components_pkey" PRIMARY KEY ("component_id");



ALTER TABLE ONLY "staging"."receipt_layout"
    ADD CONSTRAINT "receipt_layout_pkey" PRIMARY KEY ("layout_id");



ALTER TABLE ONLY "staging"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_franchise_id_purpose_key" UNIQUE ("franchise_id", "purpose");



ALTER TABLE ONLY "staging"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_pkey" PRIMARY KEY ("template_id");



ALTER TABLE ONLY "staging"."recommendation_computation_queue"
    ADD CONSTRAINT "recommendation_computation_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."work_periods"
    ADD CONSTRAINT "shift_blocks_index_time_start_key" UNIQUE ("start_date");



ALTER TABLE ONLY "staging"."shift_statuses"
    ADD CONSTRAINT "shift_statuses_pkey" PRIMARY KEY ("shift_status_id");



ALTER TABLE ONLY "staging"."shifts"
    ADD CONSTRAINT "shifts_pkey" PRIMARY KEY ("shift_id");



ALTER TABLE ONLY "staging"."spatial_ref_sys"
    ADD CONSTRAINT "spatial_ref_sys_pkey" PRIMARY KEY ("srid");



ALTER TABLE ONLY "staging"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."supplier_order_statuses"
    ADD CONSTRAINT "supplier_order_statuses_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "staging"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."suppliers"
    ADD CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_pkey" PRIMARY KEY ("temporary_order_id");



ALTER TABLE ONLY "staging"."ingredient_vectors"
    ADD CONSTRAINT "uq_ingredient_name" UNIQUE ("ingredient_name");



ALTER TABLE ONLY "staging"."user_interactions"
    ADD CONSTRAINT "user_interactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."user_settings"
    ADD CONSTRAINT "user_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."user_settings"
    ADD CONSTRAINT "user_settings_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "staging"."user_taste_clouds"
    ADD CONSTRAINT "user_taste_clouds_pkey" PRIMARY KEY ("cloud_id");



ALTER TABLE ONLY "staging"."user_taste_personalities"
    ADD CONSTRAINT "user_taste_personalities_personality_name_key" UNIQUE ("personality_name");



ALTER TABLE ONLY "staging"."user_taste_personalities"
    ADD CONSTRAINT "user_taste_personalities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."user_taste_vectors"
    ADD CONSTRAINT "user_taste_vectors_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "staging"."vector_generation_queue"
    ADD CONSTRAINT "vector_generation_queue_pkey" PRIMARY KEY ("entity_type", "entity_id");



ALTER TABLE ONLY "staging"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_user_id_item_id_context_hash_key" UNIQUE ("user_id", "item_id", "context_hash");



ALTER TABLE ONLY "staging"."work_periods"
    ADD CONSTRAINT "work_periods_pkey" PRIMARY KEY ("work_period_id");



ALTER TABLE ONLY "staging"."work_periods"
    ADD CONSTRAINT "work_periods_work_period_id_key" UNIQUE ("work_period_id");



ALTER TABLE ONLY "staging"."zorgo_ingredients"
    ADD CONSTRAINT "zorgo_ingredients_name_key" UNIQUE ("name");



ALTER TABLE ONLY "staging"."zorgo_ingredients"
    ADD CONSTRAINT "zorgo_ingredients_pkey" PRIMARY KEY ("id");



CREATE INDEX "items_franchise_id_index" ON "public"."items" USING "btree" ("franchise_id");



CREATE INDEX "locations_franchise_id_index" ON "public"."locations" USING "btree" ("franchise_id");



CREATE INDEX "ordered_items_order_id_index" ON "public"."ordered_items" USING "btree" ("order_id");



CREATE INDEX "orders_customer_id_index" ON "public"."orders" USING "btree" ("customer_id");



CREATE INDEX "orders_location_id_index" ON "public"."orders" USING "btree" ("location_id");



CREATE INDEX "idx_customers_phone_number" ON "staging"."customers" USING "btree" ("phone_number");



CREATE INDEX "idx_item_vec_cos" ON "staging"."item_flavor_vectors" USING "ivfflat" ("flavor_vector" "public"."vector_cosine_ops") WITH ("lists"='100');



CREATE INDEX "idx_layout_component_id" ON "staging"."receipt_layout" USING "btree" ("component_id");



CREATE INDEX "idx_layout_template_id" ON "staging"."receipt_layout" USING "btree" ("template_id");



CREATE INDEX "idx_metadata_ingredient_id" ON "staging"."ingredient_metadata" USING "btree" ("ingredient_id");



CREATE INDEX "idx_order_items_item_id" ON "staging"."order_items" USING "btree" ("item_id");



CREATE INDEX "idx_orders_customer_time" ON "staging"."orders" USING "btree" ("customer_id", "time_placed");



CREATE INDEX "idx_print_jobs_status" ON "staging"."print_jobs" USING "btree" ("status");



CREATE INDEX "idx_print_jobs_template_id" ON "staging"."print_jobs" USING "btree" ("template_id");



CREATE INDEX "idx_promotions_active" ON "staging"."promotions" USING "btree" ("is_active");



CREATE INDEX "idx_promotions_start_end" ON "staging"."promotions" USING "btree" ("start_date", "end_date");



CREATE INDEX "idx_similarity_cache_expires" ON "staging"."vector_similarity_cache" USING "btree" ("expires_at");



CREATE INDEX "idx_similarity_cache_user_item" ON "staging"."vector_similarity_cache" USING "btree" ("user_id", "item_id");



CREATE INDEX "idx_user_interactions_cloud_id" ON "staging"."user_interactions" USING "btree" ("cloud_id");



CREATE INDEX "idx_user_interactions_item_id" ON "staging"."user_interactions" USING "btree" ("item_id");



CREATE INDEX "idx_user_interactions_user_id" ON "staging"."user_interactions" USING "btree" ("user_id");



CREATE INDEX "idx_user_taste_clouds_centroid" ON "staging"."user_taste_clouds" USING "ivfflat" ("centroid" "public"."vector_cosine_ops") WITH ("lists"='100');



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



CREATE OR REPLACE TRIGGER "on_contextual_vector_update" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_ingredient_metadata_update" BEFORE UPDATE ON "staging"."ingredient_metadata" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_ingredient_vector_update" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_item_flavor_vector_update" BEFORE UPDATE ON "staging"."item_flavor_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_user_taste_vector_update" BEFORE UPDATE ON "staging"."user_taste_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "trg_queue_user_vector" AFTER INSERT ON "staging"."orders" FOR EACH ROW EXECUTE FUNCTION "staging"."queue_user_vector"();



CREATE OR REPLACE TRIGGER "trg_touch_im" BEFORE UPDATE ON "staging"."ingredient_metadata" FOR EACH ROW EXECUTE FUNCTION "staging"."touch_ingredient_metadata"();



CREATE OR REPLACE TRIGGER "trg_touch_iv" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "staging"."touch_ingredient_vectors"();



CREATE OR REPLACE TRIGGER "update_dashboard_layouts_updated_at" BEFORE UPDATE ON "staging"."dashboard_layouts" FOR EACH ROW EXECUTE FUNCTION "staging"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_user_settings_updated_at" BEFORE UPDATE ON "staging"."user_settings" FOR EACH ROW EXECUTE FUNCTION "staging"."update_updated_at_column"();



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



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "staging"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "staging"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."bundled_items"
    ADD CONSTRAINT "bundled_items_included_item_id_fkey" FOREIGN KEY ("included_item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."categories"
    ADD CONSTRAINT "categories_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."ingredient_categories"
    ADD CONSTRAINT "component_categories_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."component_containers"
    ADD CONSTRAINT "component_containers_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."component_containers"
    ADD CONSTRAINT "component_containers_container_id_fkey" FOREIGN KEY ("container_id") REFERENCES "staging"."containers"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."component_transactions"
    ADD CONSTRAINT "component_transactions_location_component_id_fkey" FOREIGN KEY ("location_component_id") REFERENCES "staging"."location_components"("location_component_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."components"
    ADD CONSTRAINT "components_component_type_id_fkey" FOREIGN KEY ("component_type_id") REFERENCES "staging"."component_types"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."components"
    ADD CONSTRAINT "components_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."containers"
    ADD CONSTRAINT "containers_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."contextual_update_queue"
    ADD CONSTRAINT "contextual_update_queue_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."employee_role_assignments"
    ADD CONSTRAINT "employee_role_assignments_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "staging"."employees"("employee_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employee_role_assignments"
    ADD CONSTRAINT "employee_role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "staging"."employee_roles"("role_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employee_roles"
    ADD CONSTRAINT "employee_roles_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "staging"."employees"("employee_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "staging"."shifts"("shift_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_shift_status_id_fkey" FOREIGN KEY ("shift_status_id") REFERENCES "staging"."shift_statuses"("shift_status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employees"
    ADD CONSTRAINT "employees_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id");



ALTER TABLE ONLY "staging"."employees"
    ADD CONSTRAINT "employees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."receipt_layout"
    ADD CONSTRAINT "fk_component" FOREIGN KEY ("component_id") REFERENCES "staging"."receipt_components"("component_id") ON DELETE RESTRICT;



ALTER TABLE ONLY "staging"."component_ingredients"
    ADD CONSTRAINT "fk_component_ingredients_component_id" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."component_ingredients"
    ADD CONSTRAINT "fk_component_ingredients_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."ingredients"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_flavor_vectors"
    ADD CONSTRAINT "fk_franchise" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."recommendation_computation_queue"
    ADD CONSTRAINT "fk_franchise" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."ingredient_metadata"
    ADD CONSTRAINT "fk_ingredient_name" FOREIGN KEY ("ingredient_name") REFERENCES "staging"."ingredient_vectors"("ingredient_name") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_flavor_vectors"
    ADD CONSTRAINT "fk_item" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_components"
    ADD CONSTRAINT "fk_item_components_component_id" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_components"
    ADD CONSTRAINT "fk_item_components_item_id" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."print_jobs"
    ADD CONSTRAINT "fk_print_job_template" FOREIGN KEY ("template_id") REFERENCES "staging"."receipt_templates"("template_id") ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."receipt_layout"
    ADD CONSTRAINT "fk_template" FOREIGN KEY ("template_id") REFERENCES "staging"."receipt_templates"("template_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."franchises"
    ADD CONSTRAINT "franchises_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."ingredient_metadata"
    ADD CONSTRAINT "ingredient_metadata_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."zorgo_ingredients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."ingredient_transactions"
    ADD CONSTRAINT "ingredient_transactions_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."ingredient_vectors"
    ADD CONSTRAINT "ingredient_vectors_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."zorgo_ingredients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."ingredients"
    ADD CONSTRAINT "ingredients_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."ingredients"
    ADD CONSTRAINT "ingredients_zorgo_ingredient_id_fkey" FOREIGN KEY ("zorgo_ingredient_id") REFERENCES "staging"."zorgo_ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_location_ingredient_id_fkey" FOREIGN KEY ("location_ingredient_id") REFERENCES "staging"."location_ingredients"("location_ingredient_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_transaction_type_id_fkey" FOREIGN KEY ("transaction_type_id") REFERENCES "staging"."inventory_transaction_types"("transaction_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."item_flavor_vectors"
    ADD CONSTRAINT "item_flavor_vectors_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_rule_options"
    ADD CONSTRAINT "item_rule_options_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."item_rule_options"
    ADD CONSTRAINT "item_rule_options_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "staging"."item_rules"("rule_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."item_rules"
    ADD CONSTRAINT "item_rules_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "staging"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."item_rules"
    ADD CONSTRAINT "item_rules_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."items"
    ADD CONSTRAINT "items_base_item_id_fkey" FOREIGN KEY ("base_item_id") REFERENCES "staging"."base_items"("base_item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."items"
    ADD CONSTRAINT "items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "staging"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."location_components"
    ADD CONSTRAINT "location_components_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."location_components"
    ADD CONSTRAINT "location_components_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."zorgo_ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."locations"
    ADD CONSTRAINT "locations_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."order_item_details"
    ADD CONSTRAINT "order_item_details_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."order_item_details"
    ADD CONSTRAINT "order_item_details_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "staging"."order_items"("order_item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."order_items"
    ADD CONSTRAINT "order_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."order_items"
    ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "staging"."orders"("order_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "staging"."customers"("customer_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_order_method_fkey" FOREIGN KEY ("order_method") REFERENCES "staging"."order_methods"("method_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_order_status_fkey" FOREIGN KEY ("order_status") REFERENCES "staging"."order_statuses"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_order_type_id_fkey" FOREIGN KEY ("order_type_id") REFERENCES "staging"."order_types"("order_type_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."print_jobs"
    ADD CONSTRAINT "print_jobs_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."promotions"
    ADD CONSTRAINT "promotions_promotion_type_id_fkey" FOREIGN KEY ("promotion_type_id") REFERENCES "staging"."promotion_types"("id");



ALTER TABLE ONLY "staging"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."recommendation_computation_queue"
    ADD CONSTRAINT "recommendation_computation_queue_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "staging"."customers"("customer_id");



ALTER TABLE ONLY "staging"."shifts"
    ADD CONSTRAINT "shifts_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."shifts"
    ADD CONSTRAINT "shifts_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "staging"."employee_roles"("role_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."shifts"
    ADD CONSTRAINT "shifts_work_period_id_fkey" FOREIGN KEY ("work_period_id") REFERENCES "staging"."work_periods"("work_period_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "staging"."supplier_orders"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "staging"."supplier_order_statuses"("order_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "staging"."suppliers"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."suppliers"
    ADD CONSTRAINT "suppliers_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."user_interactions"
    ADD CONSTRAINT "user_interactions_cloud_id_fkey" FOREIGN KEY ("cloud_id") REFERENCES "staging"."user_taste_clouds"("cloud_id");



ALTER TABLE ONLY "staging"."user_interactions"
    ADD CONSTRAINT "user_interactions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "staging"."customers"("customer_id");



ALTER TABLE ONLY "staging"."user_interactions"
    ADD CONSTRAINT "user_interactions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id");



ALTER TABLE ONLY "staging"."user_settings"
    ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."user_taste_vectors"
    ADD CONSTRAINT "user_taste_vectors_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "staging"."customers"("customer_id");



ALTER TABLE ONLY "staging"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id");



ALTER TABLE ONLY "staging"."work_periods"
    ADD CONSTRAINT "work_periods_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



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


CREATE POLICY "Allow authenticated read access" ON "staging"."ingredient_vectors" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated read access" ON "staging"."item_flavor_vectors" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated read access on ingredient metadata" ON "staging"."ingredient_metadata" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow users to enqueue their own context updates" ON "staging"."contextual_update_queue" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Dashboard widgets are viewable by everyone" ON "staging"."dashboard_widgets" FOR SELECT USING (true);



CREATE POLICY "Enable insert for authenticated users only" ON "staging"."categories" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Users can CRUD their own dashboard layouts" ON "staging"."dashboard_layouts" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can CRUD their own settings" ON "staging"."user_settings" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "allow delete for auth on emp shifts" ON "staging"."employee_shifts" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "allow select for franchise on auth" ON "staging"."franchises" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "allow update on emp shifts for auth" ON "staging"."employee_shifts" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



ALTER TABLE "staging"."base_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."bundled_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."container_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."contextual_update_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."customers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."dashboard_layouts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."dashboard_widgets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "delete base items for auth users" ON "staging"."base_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete bundled items for auth users" ON "staging"."bundled_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for auth users" ON "staging"."ingredient_categories" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component containers for auth users" ON "staging"."component_containers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component ingredients for auth users" ON "staging"."component_ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component transactions for auth users" ON "staging"."component_transactions" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete components for auth users" ON "staging"."components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete containers for auth users" ON "staging"."containers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete for auth on shifts" ON "staging"."shifts" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete for auth users on employees" ON "staging"."employees" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete ingredient constituents for auth users" ON "staging"."ingredient_constituents" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete ingredients for auth users" ON "staging"."ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete inventory transactions for auth users" ON "staging"."inventory_transactions" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item components for auth users" ON "staging"."item_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item rule options for auth users" ON "staging"."item_rule_options" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item rules for auth users" ON "staging"."item_rules" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete items for auth users" ON "staging"."items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete location components for auth users" ON "staging"."location_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete location ingredients for auth users" ON "staging"."location_ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete locations for auth users" ON "staging"."locations" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete on work periods for auth" ON "staging"."work_periods" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete order item details for auth users" ON "staging"."order_item_details" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete order items for auth users" ON "staging"."order_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete orders for auth users" ON "staging"."orders" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete supplier order items for auth users" ON "staging"."supplier_order_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete supplier orders for auth users" ON "staging"."supplier_orders" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete suppliers for auth users" ON "staging"."suppliers" FOR DELETE TO "authenticated" USING (true);



ALTER TABLE "staging"."employee_role_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."employee_roles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."employee_shifts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."employees" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."franchises" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_constituents" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_metadata" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredients" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "insert base items for auth users" ON "staging"."base_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert bundled items for auth users" ON "staging"."bundled_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert categories for auth users" ON "staging"."ingredient_categories" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert categories for authenticated users" ON "staging"."categories" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component containers for auth users" ON "staging"."component_containers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component ingredients for auth users" ON "staging"."component_ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component transactions for auth users" ON "staging"."component_transactions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert components for auth users" ON "staging"."components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert containers for auth users" ON "staging"."containers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employee roles" ON "staging"."employee_roles" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employee shifts" ON "staging"."employee_shifts" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employees" ON "staging"."employees" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on shift statuses" ON "staging"."shift_statuses" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on shifts" ON "staging"."shifts" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on work periods" ON "staging"."work_periods" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert ingredient constituents for auth users" ON "staging"."ingredient_constituents" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert ingredients for auth users" ON "staging"."ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert inventory transactions for auth users" ON "staging"."inventory_transactions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item components for auth users" ON "staging"."item_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item rule options for auth users" ON "staging"."item_rule_options" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item rules for auth users" ON "staging"."item_rules" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert items for auth users" ON "staging"."items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert location components for auth users" ON "staging"."location_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert location ingredients for auth users" ON "staging"."location_ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert locations for auth users" ON "staging"."locations" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert order item details for auth users" ON "staging"."order_item_details" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert order items for auth users" ON "staging"."order_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert orders for auth users" ON "staging"."orders" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert supplier order items for auth users" ON "staging"."supplier_order_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert supplier orders for auth users" ON "staging"."supplier_orders" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert suppliers for auth users" ON "staging"."suppliers" FOR INSERT TO "authenticated" WITH CHECK (true);



ALTER TABLE "staging"."inventory_transaction_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."inventory_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_flavor_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_rule_options" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_rules" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."location_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."location_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."locations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_item_details" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_methods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."orders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "read_only_personalities" ON "staging"."user_taste_personalities" FOR SELECT USING (("auth"."role"() = 'authenticated'::"text"));



ALTER TABLE "staging"."recommendation_computation_queue" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "select base items for auth users" ON "staging"."base_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select bundled items for auth users" ON "staging"."bundled_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select categories for auth users" ON "staging"."ingredient_categories" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component containers for auth users" ON "staging"."component_containers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component ingredients for auth users" ON "staging"."component_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component transactions for auth users" ON "staging"."component_transactions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component types for auth users" ON "staging"."component_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select components for auth users" ON "staging"."components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select container types from auth users" ON "staging"."container_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select containers for auth users" ON "staging"."containers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select customers for auth users" ON "staging"."customers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth on employee shifts" ON "staging"."employee_shifts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users" ON "staging"."employees" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on employee roles" ON "staging"."employee_roles" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on shifts" ON "staging"."shifts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on work periods" ON "staging"."work_periods" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select ingredient constituents for auth users" ON "staging"."ingredient_constituents" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select ingredients for auth users" ON "staging"."ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select inventory transactions for auth users" ON "staging"."inventory_transactions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item components for auth users" ON "staging"."item_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item rule options for auth users" ON "staging"."item_rule_options" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item rules for auth users" ON "staging"."item_rules" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item status for auth users" ON "staging"."item_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select items for auth users" ON "staging"."items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select location components for auth users" ON "staging"."location_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select location ingredients for auth users" ON "staging"."location_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select locations for auth users" ON "staging"."locations" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select on shift statuses for auth users" ON "staging"."shift_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order item details for auth users" ON "staging"."order_item_details" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order items for auth users" ON "staging"."order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order statuses for auth users" ON "staging"."order_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select orders for auth users" ON "staging"."orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select supplier order items for auth users" ON "staging"."supplier_order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select supplier orders for auth users" ON "staging"."supplier_orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select suppliers for auth users" ON "staging"."suppliers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select zorgo ingredients for auth users" ON "staging"."zorgo_ingredients" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "staging"."shift_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."shifts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."spatial_ref_sys" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."supplier_order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."supplier_order_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."supplier_orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."suppliers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."temporary_orders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "update base items for auth users" ON "staging"."base_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update bundled items for auth users" ON "staging"."bundled_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for auth users" ON "staging"."ingredient_categories" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component containers for auth users" ON "staging"."component_containers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component ingredients for auth users" ON "staging"."component_ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component transactions for auth users" ON "staging"."component_transactions" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update components for auth users" ON "staging"."components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update containers for auth users" ON "staging"."containers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update ingredient constituents for auth users" ON "staging"."ingredient_constituents" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update ingredients for auth users" ON "staging"."ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update inventory transactions for auth users" ON "staging"."inventory_transactions" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item components for auth users" ON "staging"."item_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item rule options for auth users" ON "staging"."item_rule_options" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item rules for auth users" ON "staging"."item_rules" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update items for auth users" ON "staging"."items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update location components for auth users" ON "staging"."location_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update location ingredients for auth users" ON "staging"."location_ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update locations for auth users" ON "staging"."locations" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update on workperiods for auth" ON "staging"."work_periods" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "update order item details for auth users" ON "staging"."order_item_details" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update order items for auth users" ON "staging"."order_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update orders for auth users" ON "staging"."orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update supplier order items for auth users" ON "staging"."supplier_order_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update supplier orders for auth users" ON "staging"."supplier_orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update suppliers for auth users" ON "staging"."suppliers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "user_insert_interaction" ON "staging"."user_interactions" FOR INSERT WITH CHECK ((("user_id")::"uuid" = "auth"."current_uid"()));



ALTER TABLE "staging"."user_interactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_read_cache" ON "staging"."vector_similarity_cache" FOR SELECT USING ((("user_id")::"uuid" = "auth"."current_uid"()));



CREATE POLICY "user_rw_interaction" ON "staging"."user_interactions" USING ((("user_id")::"uuid" = "auth"."current_uid"()));



ALTER TABLE "staging"."user_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_clouds" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_personalities" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."vector_generation_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."vector_similarity_cache" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."work_periods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."zorgo_ingredients" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."ordered_items";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."orders";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."temporary_orders";



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT USAGE ON SCHEMA "staging" TO "anon";
GRANT USAGE ON SCHEMA "staging" TO "authenticated";
GRANT USAGE ON SCHEMA "staging" TO "service_role";



GRANT ALL ON FUNCTION "public"."box2d_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."box2d_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."box2d_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box2d_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."box2d_out"("public"."box2d") TO "postgres";
GRANT ALL ON FUNCTION "public"."box2d_out"("public"."box2d") TO "anon";
GRANT ALL ON FUNCTION "public"."box2d_out"("public"."box2d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box2d_out"("public"."box2d") TO "service_role";



GRANT ALL ON FUNCTION "public"."box2df_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."box2df_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."box2df_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box2df_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."box2df_out"("public"."box2df") TO "postgres";
GRANT ALL ON FUNCTION "public"."box2df_out"("public"."box2df") TO "anon";
GRANT ALL ON FUNCTION "public"."box2df_out"("public"."box2df") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box2df_out"("public"."box2df") TO "service_role";



GRANT ALL ON FUNCTION "public"."box3d_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."box3d_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."box3d_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box3d_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."box3d_out"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."box3d_out"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."box3d_out"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box3d_out"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_analyze"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_analyze"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_analyze"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_analyze"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geography_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_out"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_out"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_out"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_out"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geography_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_send"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_send"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_send"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_send"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."geography_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_typmod_out"(integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_typmod_out"(integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geography_typmod_out"(integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_typmod_out"(integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_analyze"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_analyze"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_analyze"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_analyze"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_out"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_out"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_out"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_out"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_recv"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_recv"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_recv"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_recv"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_send"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_send"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_send"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_send"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_typmod_out"(integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_typmod_out"(integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_typmod_out"(integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_typmod_out"(integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."gidx_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."gidx_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."gidx_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gidx_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."gidx_out"("public"."gidx") TO "postgres";
GRANT ALL ON FUNCTION "public"."gidx_out"("public"."gidx") TO "anon";
GRANT ALL ON FUNCTION "public"."gidx_out"("public"."gidx") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gidx_out"("public"."gidx") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."spheroid_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."spheroid_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."spheroid_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."spheroid_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."spheroid_out"("public"."spheroid") TO "postgres";
GRANT ALL ON FUNCTION "public"."spheroid_out"("public"."spheroid") TO "anon";
GRANT ALL ON FUNCTION "public"."spheroid_out"("public"."spheroid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."spheroid_out"("public"."spheroid") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."box3d"("public"."box2d") TO "postgres";
GRANT ALL ON FUNCTION "public"."box3d"("public"."box2d") TO "anon";
GRANT ALL ON FUNCTION "public"."box3d"("public"."box2d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box3d"("public"."box2d") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("public"."box2d") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("public"."box2d") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("public"."box2d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("public"."box2d") TO "service_role";



GRANT ALL ON FUNCTION "public"."box"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."box"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."box"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."box2d"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."box2d"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."box2d"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box2d"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."geography"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."bytea"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."bytea"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."bytea"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."bytea"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography"("public"."geography", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."geography"("public"."geography", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."geography"("public"."geography", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography"("public"."geography", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."box"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."box"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."box"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."box2d"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."box2d"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."box2d"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box2d"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."box3d"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."box3d"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."box3d"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box3d"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."bytea"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."bytea"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."bytea"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."bytea"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geography"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("public"."geometry", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("public"."geometry", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("public"."geometry", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("public"."geometry", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."json"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."json"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."json"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."json"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."jsonb"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."jsonb"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."jsonb"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."jsonb"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."path"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."path"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."path"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."path"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."point"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."point"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."point"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."point"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."polygon"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."polygon"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."polygon"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."polygon"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."text"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."text"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."text"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."text"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("path") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("path") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("path") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("path") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("point") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("point") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("point") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("point") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("polygon") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("polygon") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("polygon") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("polygon") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "service_role";























































































































































































GRANT ALL ON FUNCTION "public"."_postgis_deprecate"("oldname" "text", "newname" "text", "version" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."_postgis_deprecate"("oldname" "text", "newname" "text", "version" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."_postgis_deprecate"("oldname" "text", "newname" "text", "version" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_postgis_deprecate"("oldname" "text", "newname" "text", "version" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."_postgis_index_extent"("tbl" "regclass", "col" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."_postgis_index_extent"("tbl" "regclass", "col" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."_postgis_index_extent"("tbl" "regclass", "col" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_postgis_index_extent"("tbl" "regclass", "col" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."_postgis_join_selectivity"("regclass", "text", "regclass", "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."_postgis_join_selectivity"("regclass", "text", "regclass", "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."_postgis_join_selectivity"("regclass", "text", "regclass", "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_postgis_join_selectivity"("regclass", "text", "regclass", "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."_postgis_pgsql_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."_postgis_pgsql_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."_postgis_pgsql_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."_postgis_pgsql_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."_postgis_scripts_pgsql_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."_postgis_scripts_pgsql_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."_postgis_scripts_pgsql_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."_postgis_scripts_pgsql_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."_postgis_selectivity"("tbl" "regclass", "att_name" "text", "geom" "public"."geometry", "mode" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."_postgis_selectivity"("tbl" "regclass", "att_name" "text", "geom" "public"."geometry", "mode" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."_postgis_selectivity"("tbl" "regclass", "att_name" "text", "geom" "public"."geometry", "mode" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_postgis_selectivity"("tbl" "regclass", "att_name" "text", "geom" "public"."geometry", "mode" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."_postgis_stats"("tbl" "regclass", "att_name" "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."_postgis_stats"("tbl" "regclass", "att_name" "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."_postgis_stats"("tbl" "regclass", "att_name" "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_postgis_stats"("tbl" "regclass", "att_name" "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_3ddfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_3ddfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_3ddfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_3ddfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_3ddwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_3ddwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_3ddwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_3ddwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_3dintersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_3dintersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_3dintersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_3dintersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_asgml"(integer, "public"."geometry", integer, integer, "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_asgml"(integer, "public"."geometry", integer, integer, "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_asgml"(integer, "public"."geometry", integer, integer, "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_asgml"(integer, "public"."geometry", integer, integer, "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_asx3d"(integer, "public"."geometry", integer, integer, "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_asx3d"(integer, "public"."geometry", integer, integer, "text") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_asx3d"(integer, "public"."geometry", integer, integer, "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_asx3d"(integer, "public"."geometry", integer, integer, "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_bestsrid"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_bestsrid"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_bestsrid"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_bestsrid"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_bestsrid"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_bestsrid"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_bestsrid"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_bestsrid"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_containsproperly"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_containsproperly"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_containsproperly"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_containsproperly"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_coveredby"("geog1" "public"."geography", "geog2" "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_coveredby"("geog1" "public"."geography", "geog2" "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_coveredby"("geog1" "public"."geography", "geog2" "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_coveredby"("geog1" "public"."geography", "geog2" "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_coveredby"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_coveredby"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_coveredby"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_coveredby"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_covers"("geog1" "public"."geography", "geog2" "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_covers"("geog1" "public"."geography", "geog2" "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_covers"("geog1" "public"."geography", "geog2" "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_covers"("geog1" "public"."geography", "geog2" "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_covers"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_covers"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_covers"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_covers"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_crosses"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_crosses"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_crosses"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_crosses"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_dfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_dfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_dfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_dfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_distancetree"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_distancetree"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_distancetree"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_distancetree"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_distancetree"("public"."geography", "public"."geography", double precision, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_distancetree"("public"."geography", "public"."geography", double precision, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_distancetree"("public"."geography", "public"."geography", double precision, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_distancetree"("public"."geography", "public"."geography", double precision, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography", boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography", boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography", boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography", boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography", double precision, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography", double precision, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography", double precision, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_distanceuncached"("public"."geography", "public"."geography", double precision, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_dwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_dwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_dwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_dwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_dwithin"("geog1" "public"."geography", "geog2" "public"."geography", "tolerance" double precision, "use_spheroid" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_dwithin"("geog1" "public"."geography", "geog2" "public"."geography", "tolerance" double precision, "use_spheroid" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_dwithin"("geog1" "public"."geography", "geog2" "public"."geography", "tolerance" double precision, "use_spheroid" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_dwithin"("geog1" "public"."geography", "geog2" "public"."geography", "tolerance" double precision, "use_spheroid" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_dwithinuncached"("public"."geography", "public"."geography", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_dwithinuncached"("public"."geography", "public"."geography", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_dwithinuncached"("public"."geography", "public"."geography", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_dwithinuncached"("public"."geography", "public"."geography", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_dwithinuncached"("public"."geography", "public"."geography", double precision, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_dwithinuncached"("public"."geography", "public"."geography", double precision, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_dwithinuncached"("public"."geography", "public"."geography", double precision, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_dwithinuncached"("public"."geography", "public"."geography", double precision, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_expand"("public"."geography", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_expand"("public"."geography", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_expand"("public"."geography", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_expand"("public"."geography", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_geomfromgml"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_geomfromgml"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_geomfromgml"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_geomfromgml"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_intersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_intersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_intersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_intersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_linecrossingdirection"("line1" "public"."geometry", "line2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_linecrossingdirection"("line1" "public"."geometry", "line2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_linecrossingdirection"("line1" "public"."geometry", "line2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_linecrossingdirection"("line1" "public"."geometry", "line2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_longestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_longestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_longestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_longestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_maxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_maxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_maxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_maxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_orderingequals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_orderingequals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_orderingequals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_orderingequals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_pointoutside"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_pointoutside"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_pointoutside"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_pointoutside"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_sortablehash"("geom" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_sortablehash"("geom" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_sortablehash"("geom" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_sortablehash"("geom" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_touches"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_touches"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_touches"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_touches"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_voronoi"("g1" "public"."geometry", "clip" "public"."geometry", "tolerance" double precision, "return_polygons" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_voronoi"("g1" "public"."geometry", "clip" "public"."geometry", "tolerance" double precision, "return_polygons" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."_st_voronoi"("g1" "public"."geometry", "clip" "public"."geometry", "tolerance" double precision, "return_polygons" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_voronoi"("g1" "public"."geometry", "clip" "public"."geometry", "tolerance" double precision, "return_polygons" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."_st_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."_st_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."_st_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_st_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."addauth"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."addauth"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."addauth"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."addauth"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("table_name" character varying, "column_name" character varying, "new_srid" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("table_name" character varying, "column_name" character varying, "new_srid" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("table_name" character varying, "column_name" character varying, "new_srid" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("table_name" character varying, "column_name" character varying, "new_srid" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid_in" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid_in" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid_in" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."addgeometrycolumn"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid_in" integer, "new_type" character varying, "new_dim" integer, "use_typmod" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."box3dtobox"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."box3dtobox"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."box3dtobox"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."box3dtobox"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("_likes" integer, "_dislikes" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("_likes" integer, "_dislikes" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("_likes" integer, "_dislikes" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."checkauth"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."checkauth"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."checkauth"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."checkauth"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."checkauth"("text", "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."checkauth"("text", "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."checkauth"("text", "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."checkauth"("text", "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."checkauthtrigger"() TO "postgres";
GRANT ALL ON FUNCTION "public"."checkauthtrigger"() TO "anon";
GRANT ALL ON FUNCTION "public"."checkauthtrigger"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."checkauthtrigger"() TO "service_role";



GRANT ALL ON FUNCTION "public"."contains_2d"("public"."box2df", "public"."box2df") TO "postgres";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."box2df", "public"."box2df") TO "anon";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."box2df", "public"."box2df") TO "authenticated";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."box2df", "public"."box2df") TO "service_role";



GRANT ALL ON FUNCTION "public"."contains_2d"("public"."box2df", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."box2df", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."box2df", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."box2df", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."contains_2d"("public"."geometry", "public"."box2df") TO "postgres";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."geometry", "public"."box2df") TO "anon";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."geometry", "public"."box2df") TO "authenticated";
GRANT ALL ON FUNCTION "public"."contains_2d"("public"."geometry", "public"."box2df") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_order_from_temp"("p_temporary_order_id" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."create_order_from_temp"("p_temporary_order_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_order_from_temp"("p_temporary_order_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."disablelongtransactions"() TO "postgres";
GRANT ALL ON FUNCTION "public"."disablelongtransactions"() TO "anon";
GRANT ALL ON FUNCTION "public"."disablelongtransactions"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."disablelongtransactions"() TO "service_role";



GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("table_name" character varying, "column_name" character varying) TO "postgres";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("table_name" character varying, "column_name" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("table_name" character varying, "column_name" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("table_name" character varying, "column_name" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("schema_name" character varying, "table_name" character varying, "column_name" character varying) TO "postgres";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("schema_name" character varying, "table_name" character varying, "column_name" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("schema_name" character varying, "table_name" character varying, "column_name" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("schema_name" character varying, "table_name" character varying, "column_name" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying) TO "postgres";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."dropgeometrycolumn"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."dropgeometrytable"("table_name" character varying) TO "postgres";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("table_name" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("table_name" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("table_name" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."dropgeometrytable"("schema_name" character varying, "table_name" character varying) TO "postgres";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("schema_name" character varying, "table_name" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("schema_name" character varying, "table_name" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("schema_name" character varying, "table_name" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."dropgeometrytable"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying) TO "postgres";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."dropgeometrytable"("catalog_name" character varying, "schema_name" character varying, "table_name" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."enablelongtransactions"() TO "postgres";
GRANT ALL ON FUNCTION "public"."enablelongtransactions"() TO "anon";
GRANT ALL ON FUNCTION "public"."enablelongtransactions"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enablelongtransactions"() TO "service_role";



GRANT ALL ON FUNCTION "public"."equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."find_srid"(character varying, character varying, character varying) TO "postgres";
GRANT ALL ON FUNCTION "public"."find_srid"(character varying, character varying, character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."find_srid"(character varying, character varying, character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."find_srid"(character varying, character varying, character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."geog_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geog_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geog_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geog_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_cmp"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_cmp"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_cmp"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_cmp"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_distance_knn"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_distance_knn"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_distance_knn"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_distance_knn"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_eq"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_eq"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_eq"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_eq"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_ge"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_ge"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_ge"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_ge"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gist_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gist_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gist_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gist_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gist_consistent"("internal", "public"."geography", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gist_consistent"("internal", "public"."geography", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gist_consistent"("internal", "public"."geography", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gist_consistent"("internal", "public"."geography", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gist_decompress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gist_decompress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gist_decompress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gist_decompress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gist_distance"("internal", "public"."geography", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gist_distance"("internal", "public"."geography", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gist_distance"("internal", "public"."geography", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gist_distance"("internal", "public"."geography", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gist_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gist_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gist_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gist_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gist_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gist_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gist_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gist_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gist_same"("public"."box2d", "public"."box2d", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gist_same"("public"."box2d", "public"."box2d", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gist_same"("public"."box2d", "public"."box2d", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gist_same"("public"."box2d", "public"."box2d", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gist_union"("bytea", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gist_union"("bytea", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gist_union"("bytea", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gist_union"("bytea", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_gt"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_gt"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_gt"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_gt"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_le"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_le"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_le"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_le"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_lt"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_lt"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_lt"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_lt"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_overlaps"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_overlaps"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_overlaps"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_overlaps"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_spgist_choose_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_spgist_choose_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_spgist_choose_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_spgist_choose_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_spgist_compress_nd"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_spgist_compress_nd"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_spgist_compress_nd"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_spgist_compress_nd"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_spgist_config_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_spgist_config_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_spgist_config_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_spgist_config_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_spgist_inner_consistent_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_spgist_inner_consistent_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_spgist_inner_consistent_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_spgist_inner_consistent_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_spgist_leaf_consistent_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_spgist_leaf_consistent_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_spgist_leaf_consistent_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_spgist_leaf_consistent_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geography_spgist_picksplit_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geography_spgist_picksplit_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geography_spgist_picksplit_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geography_spgist_picksplit_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geom2d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geom2d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geom2d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geom2d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geom3d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geom3d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geom3d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geom3d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geom4d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geom4d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geom4d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geom4d_brin_inclusion_add_value"("internal", "internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_above"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_above"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_above"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_above"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_below"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_below"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_below"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_below"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_cmp"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_cmp"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_cmp"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_cmp"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_contained_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_contained_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_contained_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_contained_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_contains_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_contains_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_contains_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_contains_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_contains_nd"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_contains_nd"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_contains_nd"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_contains_nd"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_distance_box"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_distance_box"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_distance_box"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_distance_box"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_distance_centroid"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_distance_centroid"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_distance_centroid"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_distance_centroid"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_distance_centroid_nd"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_distance_centroid_nd"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_distance_centroid_nd"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_distance_centroid_nd"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_distance_cpa"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_distance_cpa"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_distance_cpa"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_distance_cpa"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_eq"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_eq"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_eq"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_eq"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_ge"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_ge"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_ge"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_ge"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_compress_2d"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_compress_2d"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_compress_2d"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_compress_2d"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_compress_nd"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_compress_nd"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_compress_nd"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_compress_nd"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_consistent_2d"("internal", "public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_consistent_2d"("internal", "public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_consistent_2d"("internal", "public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_consistent_2d"("internal", "public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_consistent_nd"("internal", "public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_consistent_nd"("internal", "public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_consistent_nd"("internal", "public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_consistent_nd"("internal", "public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_decompress_2d"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_decompress_2d"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_decompress_2d"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_decompress_2d"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_decompress_nd"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_decompress_nd"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_decompress_nd"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_decompress_nd"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_distance_2d"("internal", "public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_distance_2d"("internal", "public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_distance_2d"("internal", "public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_distance_2d"("internal", "public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_distance_nd"("internal", "public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_distance_nd"("internal", "public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_distance_nd"("internal", "public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_distance_nd"("internal", "public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_penalty_2d"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_penalty_2d"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_penalty_2d"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_penalty_2d"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_penalty_nd"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_penalty_nd"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_penalty_nd"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_penalty_nd"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_picksplit_2d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_picksplit_2d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_picksplit_2d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_picksplit_2d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_picksplit_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_picksplit_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_picksplit_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_picksplit_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_same_2d"("geom1" "public"."geometry", "geom2" "public"."geometry", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_same_2d"("geom1" "public"."geometry", "geom2" "public"."geometry", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_same_2d"("geom1" "public"."geometry", "geom2" "public"."geometry", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_same_2d"("geom1" "public"."geometry", "geom2" "public"."geometry", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_same_nd"("public"."geometry", "public"."geometry", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_same_nd"("public"."geometry", "public"."geometry", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_same_nd"("public"."geometry", "public"."geometry", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_same_nd"("public"."geometry", "public"."geometry", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_sortsupport_2d"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_sortsupport_2d"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_sortsupport_2d"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_sortsupport_2d"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_union_2d"("bytea", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_union_2d"("bytea", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_union_2d"("bytea", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_union_2d"("bytea", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gist_union_nd"("bytea", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gist_union_nd"("bytea", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gist_union_nd"("bytea", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gist_union_nd"("bytea", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_gt"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_gt"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_gt"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_gt"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_hash"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_hash"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_hash"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_hash"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_le"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_le"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_le"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_le"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_left"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_left"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_left"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_left"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_lt"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_lt"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_lt"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_lt"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_overabove"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_overabove"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_overabove"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_overabove"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_overbelow"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_overbelow"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_overbelow"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_overbelow"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_overlaps_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_overlaps_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_overlaps_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_overlaps_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_overlaps_nd"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_overlaps_nd"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_overlaps_nd"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_overlaps_nd"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_overleft"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_overleft"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_overleft"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_overleft"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_overright"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_overright"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_overright"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_overright"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_right"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_right"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_right"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_right"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_same"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_same"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_same"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_same"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_same_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_same_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_same_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_same_3d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_same_nd"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_same_nd"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_same_nd"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_same_nd"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_sortsupport"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_sortsupport"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_sortsupport"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_sortsupport"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_2d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_2d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_2d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_2d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_3d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_3d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_3d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_3d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_choose_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_2d"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_2d"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_2d"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_2d"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_3d"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_3d"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_3d"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_3d"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_nd"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_nd"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_nd"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_compress_nd"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_config_2d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_2d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_2d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_2d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_config_3d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_3d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_3d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_3d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_config_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_config_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_2d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_2d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_2d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_2d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_3d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_3d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_3d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_3d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_inner_consistent_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_2d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_2d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_2d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_2d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_3d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_3d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_3d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_3d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_leaf_consistent_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_2d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_2d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_2d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_2d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_3d"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_3d"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_3d"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_3d"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_nd"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_nd"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_nd"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_spgist_picksplit_nd"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometry_within_nd"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometry_within_nd"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometry_within_nd"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometry_within_nd"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometrytype"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometrytype"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."geometrytype"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometrytype"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."geometrytype"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."geometrytype"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."geometrytype"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geometrytype"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."geomfromewkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."geomfromewkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."geomfromewkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geomfromewkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."geomfromewkt"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."geomfromewkt"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."geomfromewkt"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."geomfromewkt"("text") TO "service_role";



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



GRANT ALL ON FUNCTION "public"."get_proj4_from_srid"(integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."get_proj4_from_srid"(integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_proj4_from_srid"(integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_proj4_from_srid"(integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."gettransactionid"() TO "postgres";
GRANT ALL ON FUNCTION "public"."gettransactionid"() TO "anon";
GRANT ALL ON FUNCTION "public"."gettransactionid"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."gettransactionid"() TO "service_role";



GRANT ALL ON FUNCTION "public"."gserialized_gist_joinsel_2d"("internal", "oid", "internal", smallint) TO "postgres";
GRANT ALL ON FUNCTION "public"."gserialized_gist_joinsel_2d"("internal", "oid", "internal", smallint) TO "anon";
GRANT ALL ON FUNCTION "public"."gserialized_gist_joinsel_2d"("internal", "oid", "internal", smallint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."gserialized_gist_joinsel_2d"("internal", "oid", "internal", smallint) TO "service_role";



GRANT ALL ON FUNCTION "public"."gserialized_gist_joinsel_nd"("internal", "oid", "internal", smallint) TO "postgres";
GRANT ALL ON FUNCTION "public"."gserialized_gist_joinsel_nd"("internal", "oid", "internal", smallint) TO "anon";
GRANT ALL ON FUNCTION "public"."gserialized_gist_joinsel_nd"("internal", "oid", "internal", smallint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."gserialized_gist_joinsel_nd"("internal", "oid", "internal", smallint) TO "service_role";



GRANT ALL ON FUNCTION "public"."gserialized_gist_sel_2d"("internal", "oid", "internal", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."gserialized_gist_sel_2d"("internal", "oid", "internal", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."gserialized_gist_sel_2d"("internal", "oid", "internal", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."gserialized_gist_sel_2d"("internal", "oid", "internal", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."gserialized_gist_sel_nd"("internal", "oid", "internal", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."gserialized_gist_sel_nd"("internal", "oid", "internal", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."gserialized_gist_sel_nd"("internal", "oid", "internal", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."gserialized_gist_sel_nd"("internal", "oid", "internal", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."box2df", "public"."box2df") TO "postgres";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."box2df", "public"."box2df") TO "anon";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."box2df", "public"."box2df") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."box2df", "public"."box2df") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."box2df", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."box2df", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."box2df", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."box2df", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."geometry", "public"."box2df") TO "postgres";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."geometry", "public"."box2df") TO "anon";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."geometry", "public"."box2df") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_contained_2d"("public"."geometry", "public"."box2df") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", timestamp without time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", timestamp without time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", timestamp without time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", timestamp without time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", "text", timestamp without time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", "text", timestamp without time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", "text", timestamp without time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."lockrow"("text", "text", "text", "text", timestamp without time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."longtransactionsenabled"() TO "postgres";
GRANT ALL ON FUNCTION "public"."longtransactionsenabled"() TO "anon";
GRANT ALL ON FUNCTION "public"."longtransactionsenabled"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."longtransactionsenabled"() TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."box2df", "public"."box2df") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."box2df", "public"."box2df") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."box2df", "public"."box2df") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."box2df", "public"."box2df") TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."box2df", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."box2df", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."box2df", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."box2df", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."geometry", "public"."box2df") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."geometry", "public"."box2df") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."geometry", "public"."box2df") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_2d"("public"."geometry", "public"."box2df") TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."geography", "public"."gidx") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."geography", "public"."gidx") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."geography", "public"."gidx") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."geography", "public"."gidx") TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."gidx", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."gidx", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."gidx", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."gidx", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."gidx", "public"."gidx") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."gidx", "public"."gidx") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."gidx", "public"."gidx") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_geog"("public"."gidx", "public"."gidx") TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."geometry", "public"."gidx") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."geometry", "public"."gidx") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."geometry", "public"."gidx") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."geometry", "public"."gidx") TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."gidx", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."gidx", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."gidx", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."gidx", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."gidx", "public"."gidx") TO "postgres";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."gidx", "public"."gidx") TO "anon";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."gidx", "public"."gidx") TO "authenticated";
GRANT ALL ON FUNCTION "public"."overlaps_nd"("public"."gidx", "public"."gidx") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement", boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement", boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement", boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement", boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement", boolean, "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement", boolean, "text") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement", boolean, "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asflatgeobuf_transfn"("internal", "anyelement", boolean, "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_transfn"("internal", "anyelement") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_transfn"("internal", "anyelement") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_transfn"("internal", "anyelement") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_transfn"("internal", "anyelement") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_transfn"("internal", "anyelement", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_transfn"("internal", "anyelement", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_transfn"("internal", "anyelement", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asgeobuf_transfn"("internal", "anyelement", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_combinefn"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_combinefn"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_combinefn"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_combinefn"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_deserialfn"("bytea", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_deserialfn"("bytea", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_deserialfn"("bytea", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_deserialfn"("bytea", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_serialfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_serialfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_serialfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_serialfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer, "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer, "text") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer, "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer, "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer, "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer, "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer, "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_asmvt_transfn"("internal", "anyelement", "text", integer, "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry", double precision, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry", double precision, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry", double precision, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_accum_transfn"("internal", "public"."geometry", double precision, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_clusterintersecting_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_clusterintersecting_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_clusterintersecting_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_clusterintersecting_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_clusterwithin_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_clusterwithin_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_clusterwithin_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_clusterwithin_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_collect_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_collect_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_collect_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_collect_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_makeline_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_makeline_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_makeline_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_makeline_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_polygonize_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_polygonize_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_polygonize_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_polygonize_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_combinefn"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_combinefn"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_combinefn"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_combinefn"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_deserialfn"("bytea", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_deserialfn"("bytea", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_deserialfn"("bytea", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_deserialfn"("bytea", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_finalfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_finalfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_finalfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_finalfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_serialfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_serialfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_serialfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_serialfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_transfn"("internal", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_transfn"("internal", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_transfn"("internal", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_transfn"("internal", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_transfn"("internal", "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_transfn"("internal", "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_transfn"("internal", "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."pgis_geometry_union_parallel_transfn"("internal", "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."populate_geometry_columns"("use_typmod" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."populate_geometry_columns"("use_typmod" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."populate_geometry_columns"("use_typmod" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."populate_geometry_columns"("use_typmod" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."populate_geometry_columns"("tbl_oid" "oid", "use_typmod" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."populate_geometry_columns"("tbl_oid" "oid", "use_typmod" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."populate_geometry_columns"("tbl_oid" "oid", "use_typmod" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."populate_geometry_columns"("tbl_oid" "oid", "use_typmod" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_addbbox"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_addbbox"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_addbbox"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_addbbox"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_cache_bbox"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_cache_bbox"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_cache_bbox"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_cache_bbox"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_constraint_dims"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_constraint_dims"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_constraint_dims"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_constraint_dims"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_constraint_srid"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_constraint_srid"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_constraint_srid"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_constraint_srid"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_constraint_type"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_constraint_type"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_constraint_type"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_constraint_type"("geomschema" "text", "geomtable" "text", "geomcolumn" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_dropbbox"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_dropbbox"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_dropbbox"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_dropbbox"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_extensions_upgrade"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_extensions_upgrade"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_extensions_upgrade"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_extensions_upgrade"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_full_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_full_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_full_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_full_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_geos_noop"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_geos_noop"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_geos_noop"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_geos_noop"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_geos_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_geos_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_geos_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_geos_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_getbbox"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_getbbox"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_getbbox"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_getbbox"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_hasbbox"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_hasbbox"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_hasbbox"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_hasbbox"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_index_supportfn"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_index_supportfn"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_index_supportfn"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_index_supportfn"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_lib_build_date"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_lib_build_date"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_lib_build_date"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_lib_build_date"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_lib_revision"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_lib_revision"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_lib_revision"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_lib_revision"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_lib_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_lib_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_lib_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_lib_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_libjson_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_libjson_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_libjson_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_libjson_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_liblwgeom_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_liblwgeom_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_liblwgeom_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_liblwgeom_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_libprotobuf_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_libprotobuf_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_libprotobuf_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_libprotobuf_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_libxml_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_libxml_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_libxml_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_libxml_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_noop"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_noop"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_noop"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_noop"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_proj_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_proj_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_proj_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_proj_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_scripts_build_date"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_scripts_build_date"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_scripts_build_date"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_scripts_build_date"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_scripts_installed"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_scripts_installed"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_scripts_installed"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_scripts_installed"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_scripts_released"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_scripts_released"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_scripts_released"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_scripts_released"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_svn_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_svn_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_svn_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_svn_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_transform_geometry"("geom" "public"."geometry", "text", "text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_transform_geometry"("geom" "public"."geometry", "text", "text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_transform_geometry"("geom" "public"."geometry", "text", "text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_transform_geometry"("geom" "public"."geometry", "text", "text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_type_name"("geomname" character varying, "coord_dimension" integer, "use_new_name" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_type_name"("geomname" character varying, "coord_dimension" integer, "use_new_name" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_type_name"("geomname" character varying, "coord_dimension" integer, "use_new_name" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_type_name"("geomname" character varying, "coord_dimension" integer, "use_new_name" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_typmod_dims"(integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_typmod_dims"(integer) TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_typmod_dims"(integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_typmod_dims"(integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_typmod_srid"(integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_typmod_srid"(integer) TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_typmod_srid"(integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_typmod_srid"(integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_typmod_type"(integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_typmod_type"(integer) TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_typmod_type"(integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_typmod_type"(integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."postgis_wagyu_version"() TO "postgres";
GRANT ALL ON FUNCTION "public"."postgis_wagyu_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."postgis_wagyu_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."postgis_wagyu_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dclosestpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dclosestpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dclosestpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dclosestpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3ddfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3ddfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_3ddfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3ddfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3ddistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3ddistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3ddistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3ddistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3ddwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3ddwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_3ddwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3ddwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dintersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dintersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dintersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dintersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dlength"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dlength"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dlength"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dlength"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dlineinterpolatepoint"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dlineinterpolatepoint"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dlineinterpolatepoint"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dlineinterpolatepoint"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dlongestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dlongestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dlongestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dlongestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dmakebox"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dmakebox"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dmakebox"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dmakebox"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dmaxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dmaxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dmaxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dmaxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dperimeter"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dperimeter"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dperimeter"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dperimeter"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dshortestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dshortestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dshortestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dshortestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_addmeasure"("public"."geometry", double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_addmeasure"("public"."geometry", double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_addmeasure"("public"."geometry", double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_addmeasure"("public"."geometry", double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_addpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_addpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_addpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_addpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_addpoint"("geom1" "public"."geometry", "geom2" "public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_addpoint"("geom1" "public"."geometry", "geom2" "public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_addpoint"("geom1" "public"."geometry", "geom2" "public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_addpoint"("geom1" "public"."geometry", "geom2" "public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_affine"("public"."geometry", double precision, double precision, double precision, double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_affine"("public"."geometry", double precision, double precision, double precision, double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_affine"("public"."geometry", double precision, double precision, double precision, double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_affine"("public"."geometry", double precision, double precision, double precision, double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_affine"("public"."geometry", double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_affine"("public"."geometry", double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_affine"("public"."geometry", double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_affine"("public"."geometry", double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_angle"("line1" "public"."geometry", "line2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_angle"("line1" "public"."geometry", "line2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_angle"("line1" "public"."geometry", "line2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_angle"("line1" "public"."geometry", "line2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_angle"("pt1" "public"."geometry", "pt2" "public"."geometry", "pt3" "public"."geometry", "pt4" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_angle"("pt1" "public"."geometry", "pt2" "public"."geometry", "pt3" "public"."geometry", "pt4" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_angle"("pt1" "public"."geometry", "pt2" "public"."geometry", "pt3" "public"."geometry", "pt4" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_angle"("pt1" "public"."geometry", "pt2" "public"."geometry", "pt3" "public"."geometry", "pt4" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_area"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_area"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_area"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_area"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_area"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_area"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_area"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_area"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_area"("geog" "public"."geography", "use_spheroid" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_area"("geog" "public"."geography", "use_spheroid" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_area"("geog" "public"."geography", "use_spheroid" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_area"("geog" "public"."geography", "use_spheroid" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_area2d"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_area2d"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_area2d"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_area2d"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geography", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geography", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geography", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geography", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geometry", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geometry", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geometry", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asbinary"("public"."geometry", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asencodedpolyline"("geom" "public"."geometry", "nprecision" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asencodedpolyline"("geom" "public"."geometry", "nprecision" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asencodedpolyline"("geom" "public"."geometry", "nprecision" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asencodedpolyline"("geom" "public"."geometry", "nprecision" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asewkb"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asewkb"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asewkb"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asewkb"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asewkb"("public"."geometry", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asewkb"("public"."geometry", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asewkb"("public"."geometry", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asewkb"("public"."geometry", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asewkt"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asewkt"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asewkt"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asewkt"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geography", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geography", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geography", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geography", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asewkt"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgeojson"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgeojson"("geog" "public"."geography", "maxdecimaldigits" integer, "options" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("geog" "public"."geography", "maxdecimaldigits" integer, "options" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("geog" "public"."geography", "maxdecimaldigits" integer, "options" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("geog" "public"."geography", "maxdecimaldigits" integer, "options" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgeojson"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgeojson"("r" "record", "geom_column" "text", "maxdecimaldigits" integer, "pretty_bool" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("r" "record", "geom_column" "text", "maxdecimaldigits" integer, "pretty_bool" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("r" "record", "geom_column" "text", "maxdecimaldigits" integer, "pretty_bool" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgeojson"("r" "record", "geom_column" "text", "maxdecimaldigits" integer, "pretty_bool" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgml"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgml"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgml"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgml"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgml"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgml"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgml"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgml"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgml"("geog" "public"."geography", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgml"("geog" "public"."geography", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgml"("geog" "public"."geography", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgml"("geog" "public"."geography", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgml"("version" integer, "geog" "public"."geography", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgml"("version" integer, "geog" "public"."geography", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgml"("version" integer, "geog" "public"."geography", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgml"("version" integer, "geog" "public"."geography", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgml"("version" integer, "geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgml"("version" integer, "geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgml"("version" integer, "geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgml"("version" integer, "geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer, "nprefix" "text", "id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_ashexewkb"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_ashexewkb"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_ashexewkb"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_ashexewkb"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_ashexewkb"("public"."geometry", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_ashexewkb"("public"."geometry", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_ashexewkb"("public"."geometry", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_ashexewkb"("public"."geometry", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_askml"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_askml"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_askml"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_askml"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_askml"("geog" "public"."geography", "maxdecimaldigits" integer, "nprefix" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_askml"("geog" "public"."geography", "maxdecimaldigits" integer, "nprefix" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_askml"("geog" "public"."geography", "maxdecimaldigits" integer, "nprefix" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_askml"("geog" "public"."geography", "maxdecimaldigits" integer, "nprefix" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_askml"("geom" "public"."geometry", "maxdecimaldigits" integer, "nprefix" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_askml"("geom" "public"."geometry", "maxdecimaldigits" integer, "nprefix" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_askml"("geom" "public"."geometry", "maxdecimaldigits" integer, "nprefix" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_askml"("geom" "public"."geometry", "maxdecimaldigits" integer, "nprefix" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_aslatlontext"("geom" "public"."geometry", "tmpl" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_aslatlontext"("geom" "public"."geometry", "tmpl" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_aslatlontext"("geom" "public"."geometry", "tmpl" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_aslatlontext"("geom" "public"."geometry", "tmpl" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asmarc21"("geom" "public"."geometry", "format" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asmarc21"("geom" "public"."geometry", "format" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asmarc21"("geom" "public"."geometry", "format" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asmarc21"("geom" "public"."geometry", "format" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asmvtgeom"("geom" "public"."geometry", "bounds" "public"."box2d", "extent" integer, "buffer" integer, "clip_geom" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asmvtgeom"("geom" "public"."geometry", "bounds" "public"."box2d", "extent" integer, "buffer" integer, "clip_geom" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asmvtgeom"("geom" "public"."geometry", "bounds" "public"."box2d", "extent" integer, "buffer" integer, "clip_geom" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asmvtgeom"("geom" "public"."geometry", "bounds" "public"."box2d", "extent" integer, "buffer" integer, "clip_geom" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_assvg"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_assvg"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_assvg"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_assvg"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_assvg"("geog" "public"."geography", "rel" integer, "maxdecimaldigits" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_assvg"("geog" "public"."geography", "rel" integer, "maxdecimaldigits" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_assvg"("geog" "public"."geography", "rel" integer, "maxdecimaldigits" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_assvg"("geog" "public"."geography", "rel" integer, "maxdecimaldigits" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_assvg"("geom" "public"."geometry", "rel" integer, "maxdecimaldigits" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_assvg"("geom" "public"."geometry", "rel" integer, "maxdecimaldigits" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_assvg"("geom" "public"."geometry", "rel" integer, "maxdecimaldigits" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_assvg"("geom" "public"."geometry", "rel" integer, "maxdecimaldigits" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_astext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_astext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_astext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_astext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_astext"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_astext"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_astext"("public"."geography", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geography", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geography", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geography", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_astext"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_astext"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_astwkb"("geom" "public"."geometry", "prec" integer, "prec_z" integer, "prec_m" integer, "with_sizes" boolean, "with_boxes" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_astwkb"("geom" "public"."geometry", "prec" integer, "prec_z" integer, "prec_m" integer, "with_sizes" boolean, "with_boxes" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_astwkb"("geom" "public"."geometry", "prec" integer, "prec_z" integer, "prec_m" integer, "with_sizes" boolean, "with_boxes" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_astwkb"("geom" "public"."geometry", "prec" integer, "prec_z" integer, "prec_m" integer, "with_sizes" boolean, "with_boxes" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_astwkb"("geom" "public"."geometry"[], "ids" bigint[], "prec" integer, "prec_z" integer, "prec_m" integer, "with_sizes" boolean, "with_boxes" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_astwkb"("geom" "public"."geometry"[], "ids" bigint[], "prec" integer, "prec_z" integer, "prec_m" integer, "with_sizes" boolean, "with_boxes" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_astwkb"("geom" "public"."geometry"[], "ids" bigint[], "prec" integer, "prec_z" integer, "prec_m" integer, "with_sizes" boolean, "with_boxes" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_astwkb"("geom" "public"."geometry"[], "ids" bigint[], "prec" integer, "prec_z" integer, "prec_m" integer, "with_sizes" boolean, "with_boxes" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asx3d"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asx3d"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asx3d"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asx3d"("geom" "public"."geometry", "maxdecimaldigits" integer, "options" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_azimuth"("geog1" "public"."geography", "geog2" "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_azimuth"("geog1" "public"."geography", "geog2" "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_azimuth"("geog1" "public"."geography", "geog2" "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_azimuth"("geog1" "public"."geography", "geog2" "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_azimuth"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_azimuth"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_azimuth"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_azimuth"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_bdmpolyfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_bdmpolyfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_bdmpolyfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_bdmpolyfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_bdpolyfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_bdpolyfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_bdpolyfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_bdpolyfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_boundary"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_boundary"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_boundary"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_boundary"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_boundingdiagonal"("geom" "public"."geometry", "fits" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_boundingdiagonal"("geom" "public"."geometry", "fits" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_boundingdiagonal"("geom" "public"."geometry", "fits" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_boundingdiagonal"("geom" "public"."geometry", "fits" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_box2dfromgeohash"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_box2dfromgeohash"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_box2dfromgeohash"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_box2dfromgeohash"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision, "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision, "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision, "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buffer"("text", double precision, "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision, "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision, "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision, "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buffer"("public"."geography", double precision, "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buffer"("geom" "public"."geometry", "radius" double precision, "quadsegs" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buffer"("geom" "public"."geometry", "radius" double precision, "quadsegs" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_buffer"("geom" "public"."geometry", "radius" double precision, "quadsegs" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buffer"("geom" "public"."geometry", "radius" double precision, "quadsegs" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buffer"("geom" "public"."geometry", "radius" double precision, "options" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buffer"("geom" "public"."geometry", "radius" double precision, "options" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_buffer"("geom" "public"."geometry", "radius" double precision, "options" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buffer"("geom" "public"."geometry", "radius" double precision, "options" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_buildarea"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_buildarea"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_buildarea"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_buildarea"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_centroid"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_centroid"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_centroid"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_centroid"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_centroid"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_centroid"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_centroid"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_centroid"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_centroid"("public"."geography", "use_spheroid" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_centroid"("public"."geography", "use_spheroid" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_centroid"("public"."geography", "use_spheroid" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_centroid"("public"."geography", "use_spheroid" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_chaikinsmoothing"("public"."geometry", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_chaikinsmoothing"("public"."geometry", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_chaikinsmoothing"("public"."geometry", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_chaikinsmoothing"("public"."geometry", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_cleangeometry"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_cleangeometry"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_cleangeometry"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_cleangeometry"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_clipbybox2d"("geom" "public"."geometry", "box" "public"."box2d") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_clipbybox2d"("geom" "public"."geometry", "box" "public"."box2d") TO "anon";
GRANT ALL ON FUNCTION "public"."st_clipbybox2d"("geom" "public"."geometry", "box" "public"."box2d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_clipbybox2d"("geom" "public"."geometry", "box" "public"."box2d") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_closestpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_closestpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_closestpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_closestpoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_closestpointofapproach"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_closestpointofapproach"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_closestpointofapproach"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_closestpointofapproach"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_clusterdbscan"("public"."geometry", "eps" double precision, "minpoints" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_clusterdbscan"("public"."geometry", "eps" double precision, "minpoints" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_clusterdbscan"("public"."geometry", "eps" double precision, "minpoints" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_clusterdbscan"("public"."geometry", "eps" double precision, "minpoints" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_clusterintersecting"("public"."geometry"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_clusterintersecting"("public"."geometry"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."st_clusterintersecting"("public"."geometry"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_clusterintersecting"("public"."geometry"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_clusterkmeans"("geom" "public"."geometry", "k" integer, "max_radius" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_clusterkmeans"("geom" "public"."geometry", "k" integer, "max_radius" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_clusterkmeans"("geom" "public"."geometry", "k" integer, "max_radius" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_clusterkmeans"("geom" "public"."geometry", "k" integer, "max_radius" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_clusterwithin"("public"."geometry"[], double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_clusterwithin"("public"."geometry"[], double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_clusterwithin"("public"."geometry"[], double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_clusterwithin"("public"."geometry"[], double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_collect"("public"."geometry"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_collect"("public"."geometry"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."st_collect"("public"."geometry"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_collect"("public"."geometry"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_collect"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_collect"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_collect"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_collect"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_collectionextract"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_collectionextract"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_collectionextract"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_collectionextract"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_collectionextract"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_collectionextract"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_collectionextract"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_collectionextract"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_collectionhomogenize"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_collectionhomogenize"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_collectionhomogenize"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_collectionhomogenize"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box2d", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box2d", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box2d", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box2d", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box3d", "public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box3d", "public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box3d", "public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box3d", "public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box3d", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box3d", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box3d", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_combinebbox"("public"."box3d", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_concavehull"("param_geom" "public"."geometry", "param_pctconvex" double precision, "param_allow_holes" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_concavehull"("param_geom" "public"."geometry", "param_pctconvex" double precision, "param_allow_holes" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_concavehull"("param_geom" "public"."geometry", "param_pctconvex" double precision, "param_allow_holes" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_concavehull"("param_geom" "public"."geometry", "param_pctconvex" double precision, "param_allow_holes" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_contains"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_containsproperly"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_containsproperly"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_containsproperly"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_containsproperly"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_convexhull"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_convexhull"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_convexhull"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_convexhull"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_coorddim"("geometry" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_coorddim"("geometry" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_coorddim"("geometry" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_coorddim"("geometry" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_coveredby"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_coveredby"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_coveredby"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_coveredby"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_coveredby"("geog1" "public"."geography", "geog2" "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_coveredby"("geog1" "public"."geography", "geog2" "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_coveredby"("geog1" "public"."geography", "geog2" "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_coveredby"("geog1" "public"."geography", "geog2" "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_coveredby"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_coveredby"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_coveredby"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_coveredby"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_covers"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_covers"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_covers"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_covers"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_covers"("geog1" "public"."geography", "geog2" "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_covers"("geog1" "public"."geography", "geog2" "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_covers"("geog1" "public"."geography", "geog2" "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_covers"("geog1" "public"."geography", "geog2" "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_covers"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_covers"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_covers"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_covers"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_cpawithin"("public"."geometry", "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_cpawithin"("public"."geometry", "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_cpawithin"("public"."geometry", "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_cpawithin"("public"."geometry", "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_crosses"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_crosses"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_crosses"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_crosses"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_curvetoline"("geom" "public"."geometry", "tol" double precision, "toltype" integer, "flags" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_curvetoline"("geom" "public"."geometry", "tol" double precision, "toltype" integer, "flags" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_curvetoline"("geom" "public"."geometry", "tol" double precision, "toltype" integer, "flags" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_curvetoline"("geom" "public"."geometry", "tol" double precision, "toltype" integer, "flags" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_delaunaytriangles"("g1" "public"."geometry", "tolerance" double precision, "flags" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_delaunaytriangles"("g1" "public"."geometry", "tolerance" double precision, "flags" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_delaunaytriangles"("g1" "public"."geometry", "tolerance" double precision, "flags" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_delaunaytriangles"("g1" "public"."geometry", "tolerance" double precision, "flags" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_dfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dfullywithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_difference"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_difference"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_difference"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_difference"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dimension"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dimension"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_dimension"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dimension"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_disjoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_disjoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_disjoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_disjoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_distance"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_distance"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_distance"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_distance"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_distance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_distance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_distance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_distance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_distance"("geog1" "public"."geography", "geog2" "public"."geography", "use_spheroid" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_distance"("geog1" "public"."geography", "geog2" "public"."geography", "use_spheroid" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_distance"("geog1" "public"."geography", "geog2" "public"."geography", "use_spheroid" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_distance"("geog1" "public"."geography", "geog2" "public"."geography", "use_spheroid" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_distancecpa"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_distancecpa"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_distancecpa"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_distancecpa"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_distancesphere"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_distancesphere"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_distancesphere"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_distancesphere"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_distancesphere"("geom1" "public"."geometry", "geom2" "public"."geometry", "radius" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_distancesphere"("geom1" "public"."geometry", "geom2" "public"."geometry", "radius" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_distancesphere"("geom1" "public"."geometry", "geom2" "public"."geometry", "radius" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_distancesphere"("geom1" "public"."geometry", "geom2" "public"."geometry", "radius" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_distancespheroid"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_distancespheroid"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_distancespheroid"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_distancespheroid"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_distancespheroid"("geom1" "public"."geometry", "geom2" "public"."geometry", "public"."spheroid") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_distancespheroid"("geom1" "public"."geometry", "geom2" "public"."geometry", "public"."spheroid") TO "anon";
GRANT ALL ON FUNCTION "public"."st_distancespheroid"("geom1" "public"."geometry", "geom2" "public"."geometry", "public"."spheroid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_distancespheroid"("geom1" "public"."geometry", "geom2" "public"."geometry", "public"."spheroid") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dump"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dump"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_dump"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dump"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dumppoints"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dumppoints"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_dumppoints"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dumppoints"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dumprings"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dumprings"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_dumprings"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dumprings"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dumpsegments"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dumpsegments"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_dumpsegments"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dumpsegments"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dwithin"("text", "text", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dwithin"("text", "text", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_dwithin"("text", "text", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dwithin"("text", "text", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_dwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dwithin"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_dwithin"("geog1" "public"."geography", "geog2" "public"."geography", "tolerance" double precision, "use_spheroid" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_dwithin"("geog1" "public"."geography", "geog2" "public"."geography", "tolerance" double precision, "use_spheroid" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_dwithin"("geog1" "public"."geography", "geog2" "public"."geography", "tolerance" double precision, "use_spheroid" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_dwithin"("geog1" "public"."geography", "geog2" "public"."geography", "tolerance" double precision, "use_spheroid" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_endpoint"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_endpoint"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_endpoint"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_endpoint"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_envelope"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_envelope"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_envelope"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_envelope"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_equals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text", "text", boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text", "text", boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text", "text", boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_estimatedextent"("text", "text", "text", boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_expand"("public"."box2d", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."box2d", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."box2d", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."box2d", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_expand"("public"."box3d", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."box3d", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."box3d", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."box3d", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_expand"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_expand"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_expand"("box" "public"."box2d", "dx" double precision, "dy" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_expand"("box" "public"."box2d", "dx" double precision, "dy" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_expand"("box" "public"."box2d", "dx" double precision, "dy" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_expand"("box" "public"."box2d", "dx" double precision, "dy" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_expand"("box" "public"."box3d", "dx" double precision, "dy" double precision, "dz" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_expand"("box" "public"."box3d", "dx" double precision, "dy" double precision, "dz" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_expand"("box" "public"."box3d", "dx" double precision, "dy" double precision, "dz" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_expand"("box" "public"."box3d", "dx" double precision, "dy" double precision, "dz" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_expand"("geom" "public"."geometry", "dx" double precision, "dy" double precision, "dz" double precision, "dm" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_expand"("geom" "public"."geometry", "dx" double precision, "dy" double precision, "dz" double precision, "dm" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_expand"("geom" "public"."geometry", "dx" double precision, "dy" double precision, "dz" double precision, "dm" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_expand"("geom" "public"."geometry", "dx" double precision, "dy" double precision, "dz" double precision, "dm" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_exteriorring"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_exteriorring"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_exteriorring"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_exteriorring"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_filterbym"("public"."geometry", double precision, double precision, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_filterbym"("public"."geometry", double precision, double precision, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_filterbym"("public"."geometry", double precision, double precision, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_filterbym"("public"."geometry", double precision, double precision, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_findextent"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_findextent"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_findextent"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_findextent"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_findextent"("text", "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_findextent"("text", "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_findextent"("text", "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_findextent"("text", "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_flipcoordinates"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_flipcoordinates"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_flipcoordinates"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_flipcoordinates"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_force2d"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_force2d"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_force2d"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_force2d"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_force3d"("geom" "public"."geometry", "zvalue" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_force3d"("geom" "public"."geometry", "zvalue" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_force3d"("geom" "public"."geometry", "zvalue" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_force3d"("geom" "public"."geometry", "zvalue" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_force3dm"("geom" "public"."geometry", "mvalue" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_force3dm"("geom" "public"."geometry", "mvalue" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_force3dm"("geom" "public"."geometry", "mvalue" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_force3dm"("geom" "public"."geometry", "mvalue" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_force3dz"("geom" "public"."geometry", "zvalue" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_force3dz"("geom" "public"."geometry", "zvalue" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_force3dz"("geom" "public"."geometry", "zvalue" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_force3dz"("geom" "public"."geometry", "zvalue" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_force4d"("geom" "public"."geometry", "zvalue" double precision, "mvalue" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_force4d"("geom" "public"."geometry", "zvalue" double precision, "mvalue" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_force4d"("geom" "public"."geometry", "zvalue" double precision, "mvalue" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_force4d"("geom" "public"."geometry", "zvalue" double precision, "mvalue" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_forcecollection"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_forcecollection"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_forcecollection"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_forcecollection"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_forcecurve"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_forcecurve"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_forcecurve"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_forcecurve"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_forcepolygonccw"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_forcepolygonccw"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_forcepolygonccw"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_forcepolygonccw"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_forcepolygoncw"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_forcepolygoncw"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_forcepolygoncw"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_forcepolygoncw"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_forcerhr"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_forcerhr"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_forcerhr"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_forcerhr"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_forcesfs"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_forcesfs"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_forcesfs"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_forcesfs"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_forcesfs"("public"."geometry", "version" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_forcesfs"("public"."geometry", "version" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_forcesfs"("public"."geometry", "version" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_forcesfs"("public"."geometry", "version" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_frechetdistance"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_frechetdistance"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_frechetdistance"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_frechetdistance"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_fromflatgeobuf"("anyelement", "bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_fromflatgeobuf"("anyelement", "bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_fromflatgeobuf"("anyelement", "bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_fromflatgeobuf"("anyelement", "bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_fromflatgeobuftotable"("text", "text", "bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_fromflatgeobuftotable"("text", "text", "bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_fromflatgeobuftotable"("text", "text", "bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_fromflatgeobuftotable"("text", "text", "bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_generatepoints"("area" "public"."geometry", "npoints" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_generatepoints"("area" "public"."geometry", "npoints" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_generatepoints"("area" "public"."geometry", "npoints" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_generatepoints"("area" "public"."geometry", "npoints" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_generatepoints"("area" "public"."geometry", "npoints" integer, "seed" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_generatepoints"("area" "public"."geometry", "npoints" integer, "seed" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_generatepoints"("area" "public"."geometry", "npoints" integer, "seed" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_generatepoints"("area" "public"."geometry", "npoints" integer, "seed" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geogfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geogfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geogfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geogfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geogfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geogfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geogfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geogfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geographyfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geographyfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geographyfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geographyfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geohash"("geog" "public"."geography", "maxchars" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geohash"("geog" "public"."geography", "maxchars" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geohash"("geog" "public"."geography", "maxchars" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geohash"("geog" "public"."geography", "maxchars" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geohash"("geom" "public"."geometry", "maxchars" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geohash"("geom" "public"."geometry", "maxchars" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geohash"("geom" "public"."geometry", "maxchars" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geohash"("geom" "public"."geometry", "maxchars" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomcollfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomcollfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomcollfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomcollfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomcollfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomcollfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomcollfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomcollfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomcollfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomcollfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomcollfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomcollfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomcollfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomcollfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomcollfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomcollfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geometricmedian"("g" "public"."geometry", "tolerance" double precision, "max_iter" integer, "fail_if_not_converged" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geometricmedian"("g" "public"."geometry", "tolerance" double precision, "max_iter" integer, "fail_if_not_converged" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geometricmedian"("g" "public"."geometry", "tolerance" double precision, "max_iter" integer, "fail_if_not_converged" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geometricmedian"("g" "public"."geometry", "tolerance" double precision, "max_iter" integer, "fail_if_not_converged" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geometryfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geometryfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geometryfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geometryfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geometryfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geometryfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geometryfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geometryfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geometryn"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geometryn"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geometryn"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geometryn"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geometrytype"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geometrytype"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geometrytype"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geometrytype"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromewkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromewkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromewkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromewkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromewkt"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromewkt"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromewkt"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromewkt"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromgeohash"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromgeohash"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromgeohash"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromgeohash"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("json") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("json") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("json") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("json") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("jsonb") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromgeojson"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromgml"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromgml"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromgml"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromgml"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromgml"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromgml"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromgml"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromgml"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromkml"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromkml"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromkml"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromkml"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfrommarc21"("marc21xml" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfrommarc21"("marc21xml" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfrommarc21"("marc21xml" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfrommarc21"("marc21xml" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromtwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromtwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromtwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromtwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_geomfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_geomfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_geomfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_geomfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_gmltosql"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_gmltosql"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_gmltosql"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_gmltosql"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_gmltosql"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_gmltosql"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_gmltosql"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_gmltosql"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_hasarc"("geometry" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_hasarc"("geometry" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_hasarc"("geometry" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_hasarc"("geometry" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_hausdorffdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_hausdorffdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_hausdorffdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_hausdorffdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_hausdorffdistance"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_hausdorffdistance"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_hausdorffdistance"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_hausdorffdistance"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_hexagon"("size" double precision, "cell_i" integer, "cell_j" integer, "origin" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_hexagon"("size" double precision, "cell_i" integer, "cell_j" integer, "origin" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_hexagon"("size" double precision, "cell_i" integer, "cell_j" integer, "origin" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_hexagon"("size" double precision, "cell_i" integer, "cell_j" integer, "origin" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_hexagongrid"("size" double precision, "bounds" "public"."geometry", OUT "geom" "public"."geometry", OUT "i" integer, OUT "j" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_hexagongrid"("size" double precision, "bounds" "public"."geometry", OUT "geom" "public"."geometry", OUT "i" integer, OUT "j" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_hexagongrid"("size" double precision, "bounds" "public"."geometry", OUT "geom" "public"."geometry", OUT "i" integer, OUT "j" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_hexagongrid"("size" double precision, "bounds" "public"."geometry", OUT "geom" "public"."geometry", OUT "i" integer, OUT "j" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_interiorringn"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_interiorringn"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_interiorringn"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_interiorringn"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_interpolatepoint"("line" "public"."geometry", "point" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_interpolatepoint"("line" "public"."geometry", "point" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_interpolatepoint"("line" "public"."geometry", "point" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_interpolatepoint"("line" "public"."geometry", "point" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_intersection"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_intersection"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_intersection"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_intersection"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_intersection"("public"."geography", "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_intersection"("public"."geography", "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_intersection"("public"."geography", "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_intersection"("public"."geography", "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_intersection"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_intersection"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_intersection"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_intersection"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_intersects"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_intersects"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_intersects"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_intersects"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_intersects"("geog1" "public"."geography", "geog2" "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_intersects"("geog1" "public"."geography", "geog2" "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_intersects"("geog1" "public"."geography", "geog2" "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_intersects"("geog1" "public"."geography", "geog2" "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_intersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_intersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_intersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_intersects"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isclosed"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isclosed"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_isclosed"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isclosed"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_iscollection"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_iscollection"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_iscollection"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_iscollection"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isempty"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isempty"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_isempty"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isempty"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_ispolygonccw"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_ispolygonccw"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_ispolygonccw"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_ispolygonccw"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_ispolygoncw"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_ispolygoncw"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_ispolygoncw"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_ispolygoncw"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isring"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isring"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_isring"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isring"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_issimple"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_issimple"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_issimple"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_issimple"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isvalid"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isvalid"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_isvalid"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isvalid"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isvalid"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isvalid"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_isvalid"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isvalid"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isvaliddetail"("geom" "public"."geometry", "flags" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isvaliddetail"("geom" "public"."geometry", "flags" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_isvaliddetail"("geom" "public"."geometry", "flags" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isvaliddetail"("geom" "public"."geometry", "flags" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isvalidreason"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isvalidreason"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_isvalidreason"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isvalidreason"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isvalidreason"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isvalidreason"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_isvalidreason"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isvalidreason"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_isvalidtrajectory"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_isvalidtrajectory"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_isvalidtrajectory"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_isvalidtrajectory"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_length"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_length"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_length"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_length"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_length"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_length"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_length"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_length"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_length"("geog" "public"."geography", "use_spheroid" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_length"("geog" "public"."geography", "use_spheroid" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_length"("geog" "public"."geography", "use_spheroid" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_length"("geog" "public"."geography", "use_spheroid" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_length2d"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_length2d"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_length2d"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_length2d"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_length2dspheroid"("public"."geometry", "public"."spheroid") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_length2dspheroid"("public"."geometry", "public"."spheroid") TO "anon";
GRANT ALL ON FUNCTION "public"."st_length2dspheroid"("public"."geometry", "public"."spheroid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_length2dspheroid"("public"."geometry", "public"."spheroid") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_lengthspheroid"("public"."geometry", "public"."spheroid") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_lengthspheroid"("public"."geometry", "public"."spheroid") TO "anon";
GRANT ALL ON FUNCTION "public"."st_lengthspheroid"("public"."geometry", "public"."spheroid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_lengthspheroid"("public"."geometry", "public"."spheroid") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_letters"("letters" "text", "font" "json") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_letters"("letters" "text", "font" "json") TO "anon";
GRANT ALL ON FUNCTION "public"."st_letters"("letters" "text", "font" "json") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_letters"("letters" "text", "font" "json") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linecrossingdirection"("line1" "public"."geometry", "line2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linecrossingdirection"("line1" "public"."geometry", "line2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_linecrossingdirection"("line1" "public"."geometry", "line2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linecrossingdirection"("line1" "public"."geometry", "line2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linefromencodedpolyline"("txtin" "text", "nprecision" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linefromencodedpolyline"("txtin" "text", "nprecision" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_linefromencodedpolyline"("txtin" "text", "nprecision" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linefromencodedpolyline"("txtin" "text", "nprecision" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linefrommultipoint"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linefrommultipoint"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_linefrommultipoint"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linefrommultipoint"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linefromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linefromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_linefromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linefromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linefromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linefromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_linefromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linefromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linefromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linefromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_linefromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linefromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linefromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linefromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_linefromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linefromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_lineinterpolatepoint"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_lineinterpolatepoint"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_lineinterpolatepoint"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_lineinterpolatepoint"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_lineinterpolatepoints"("public"."geometry", double precision, "repeat" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_lineinterpolatepoints"("public"."geometry", double precision, "repeat" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_lineinterpolatepoints"("public"."geometry", double precision, "repeat" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_lineinterpolatepoints"("public"."geometry", double precision, "repeat" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linelocatepoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linelocatepoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_linelocatepoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linelocatepoint"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linemerge"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linemerge"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_linemerge"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linemerge"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linemerge"("public"."geometry", boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linemerge"("public"."geometry", boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_linemerge"("public"."geometry", boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linemerge"("public"."geometry", boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linestringfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linestringfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_linestringfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linestringfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linestringfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linestringfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_linestringfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linestringfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linesubstring"("public"."geometry", double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linesubstring"("public"."geometry", double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_linesubstring"("public"."geometry", double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linesubstring"("public"."geometry", double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_linetocurve"("geometry" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_linetocurve"("geometry" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_linetocurve"("geometry" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_linetocurve"("geometry" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_locatealong"("geometry" "public"."geometry", "measure" double precision, "leftrightoffset" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_locatealong"("geometry" "public"."geometry", "measure" double precision, "leftrightoffset" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_locatealong"("geometry" "public"."geometry", "measure" double precision, "leftrightoffset" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_locatealong"("geometry" "public"."geometry", "measure" double precision, "leftrightoffset" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_locatebetween"("geometry" "public"."geometry", "frommeasure" double precision, "tomeasure" double precision, "leftrightoffset" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_locatebetween"("geometry" "public"."geometry", "frommeasure" double precision, "tomeasure" double precision, "leftrightoffset" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_locatebetween"("geometry" "public"."geometry", "frommeasure" double precision, "tomeasure" double precision, "leftrightoffset" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_locatebetween"("geometry" "public"."geometry", "frommeasure" double precision, "tomeasure" double precision, "leftrightoffset" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_locatebetweenelevations"("geometry" "public"."geometry", "fromelevation" double precision, "toelevation" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_locatebetweenelevations"("geometry" "public"."geometry", "fromelevation" double precision, "toelevation" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_locatebetweenelevations"("geometry" "public"."geometry", "fromelevation" double precision, "toelevation" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_locatebetweenelevations"("geometry" "public"."geometry", "fromelevation" double precision, "toelevation" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_longestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_longestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_longestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_longestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_m"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_m"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_m"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_m"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makebox2d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makebox2d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_makebox2d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makebox2d"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makeenvelope"(double precision, double precision, double precision, double precision, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makeenvelope"(double precision, double precision, double precision, double precision, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_makeenvelope"(double precision, double precision, double precision, double precision, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makeenvelope"(double precision, double precision, double precision, double precision, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makeline"("public"."geometry"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makeline"("public"."geometry"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."st_makeline"("public"."geometry"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makeline"("public"."geometry"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makeline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makeline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_makeline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makeline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makepoint"(double precision, double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makepointm"(double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makepointm"(double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_makepointm"(double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makepointm"(double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makepolygon"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makepolygon"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_makepolygon"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makepolygon"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makepolygon"("public"."geometry", "public"."geometry"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makepolygon"("public"."geometry", "public"."geometry"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."st_makepolygon"("public"."geometry", "public"."geometry"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makepolygon"("public"."geometry", "public"."geometry"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makevalid"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makevalid"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_makevalid"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makevalid"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makevalid"("geom" "public"."geometry", "params" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makevalid"("geom" "public"."geometry", "params" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_makevalid"("geom" "public"."geometry", "params" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makevalid"("geom" "public"."geometry", "params" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_maxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_maxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_maxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_maxdistance"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_maximuminscribedcircle"("public"."geometry", OUT "center" "public"."geometry", OUT "nearest" "public"."geometry", OUT "radius" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_maximuminscribedcircle"("public"."geometry", OUT "center" "public"."geometry", OUT "nearest" "public"."geometry", OUT "radius" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_maximuminscribedcircle"("public"."geometry", OUT "center" "public"."geometry", OUT "nearest" "public"."geometry", OUT "radius" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_maximuminscribedcircle"("public"."geometry", OUT "center" "public"."geometry", OUT "nearest" "public"."geometry", OUT "radius" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_memsize"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_memsize"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_memsize"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_memsize"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_minimumboundingcircle"("inputgeom" "public"."geometry", "segs_per_quarter" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_minimumboundingcircle"("inputgeom" "public"."geometry", "segs_per_quarter" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_minimumboundingcircle"("inputgeom" "public"."geometry", "segs_per_quarter" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_minimumboundingcircle"("inputgeom" "public"."geometry", "segs_per_quarter" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_minimumboundingradius"("public"."geometry", OUT "center" "public"."geometry", OUT "radius" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_minimumboundingradius"("public"."geometry", OUT "center" "public"."geometry", OUT "radius" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_minimumboundingradius"("public"."geometry", OUT "center" "public"."geometry", OUT "radius" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_minimumboundingradius"("public"."geometry", OUT "center" "public"."geometry", OUT "radius" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_minimumclearance"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_minimumclearance"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_minimumclearance"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_minimumclearance"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_minimumclearanceline"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_minimumclearanceline"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_minimumclearanceline"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_minimumclearanceline"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mlinefromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mlinefromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_mlinefromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mlinefromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mlinefromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mlinefromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_mlinefromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mlinefromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mlinefromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mlinefromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_mlinefromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mlinefromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mlinefromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mlinefromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_mlinefromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mlinefromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mpointfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mpointfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_mpointfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mpointfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mpointfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mpointfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_mpointfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mpointfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mpointfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mpointfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_mpointfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mpointfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mpointfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mpointfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_mpointfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mpointfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mpolyfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mpolyfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_mpolyfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mpolyfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mpolyfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mpolyfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_mpolyfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mpolyfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mpolyfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mpolyfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_mpolyfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mpolyfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_mpolyfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_mpolyfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_mpolyfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_mpolyfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multi"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multi"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_multi"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multi"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multilinefromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multilinefromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_multilinefromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multilinefromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multilinestringfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multilinestringfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_multilinestringfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multilinestringfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multilinestringfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multilinestringfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_multilinestringfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multilinestringfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multipointfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multipointfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_multipointfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multipointfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multipointfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multipointfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_multipointfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multipointfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multipointfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multipointfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_multipointfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multipointfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multipolyfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multipolyfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_multipolyfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multipolyfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multipolyfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multipolyfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_multipolyfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multipolyfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multipolygonfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multipolygonfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_multipolygonfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multipolygonfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_multipolygonfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_multipolygonfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_multipolygonfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_multipolygonfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_ndims"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_ndims"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_ndims"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_ndims"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_node"("g" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_node"("g" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_node"("g" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_node"("g" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_normalize"("geom" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_normalize"("geom" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_normalize"("geom" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_normalize"("geom" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_npoints"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_npoints"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_npoints"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_npoints"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_nrings"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_nrings"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_nrings"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_nrings"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_numgeometries"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_numgeometries"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_numgeometries"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_numgeometries"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_numinteriorring"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_numinteriorring"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_numinteriorring"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_numinteriorring"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_numinteriorrings"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_numinteriorrings"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_numinteriorrings"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_numinteriorrings"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_numpatches"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_numpatches"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_numpatches"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_numpatches"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_numpoints"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_numpoints"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_numpoints"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_numpoints"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_offsetcurve"("line" "public"."geometry", "distance" double precision, "params" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_offsetcurve"("line" "public"."geometry", "distance" double precision, "params" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_offsetcurve"("line" "public"."geometry", "distance" double precision, "params" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_offsetcurve"("line" "public"."geometry", "distance" double precision, "params" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_orderingequals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_orderingequals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_orderingequals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_orderingequals"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_orientedenvelope"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_orientedenvelope"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_orientedenvelope"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_orientedenvelope"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_overlaps"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_patchn"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_patchn"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_patchn"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_patchn"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_perimeter"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_perimeter"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_perimeter"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_perimeter"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_perimeter"("geog" "public"."geography", "use_spheroid" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_perimeter"("geog" "public"."geography", "use_spheroid" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_perimeter"("geog" "public"."geography", "use_spheroid" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_perimeter"("geog" "public"."geography", "use_spheroid" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_perimeter2d"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_perimeter2d"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_perimeter2d"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_perimeter2d"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_point"(double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_point"(double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_point"(double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_point"(double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_point"(double precision, double precision, "srid" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_point"(double precision, double precision, "srid" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_point"(double precision, double precision, "srid" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_point"(double precision, double precision, "srid" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointfromgeohash"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointfromgeohash"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointfromgeohash"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointfromgeohash"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointinsidecircle"("public"."geometry", double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointinsidecircle"("public"."geometry", double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointinsidecircle"("public"."geometry", double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointinsidecircle"("public"."geometry", double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointm"("xcoordinate" double precision, "ycoordinate" double precision, "mcoordinate" double precision, "srid" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointm"("xcoordinate" double precision, "ycoordinate" double precision, "mcoordinate" double precision, "srid" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointm"("xcoordinate" double precision, "ycoordinate" double precision, "mcoordinate" double precision, "srid" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointm"("xcoordinate" double precision, "ycoordinate" double precision, "mcoordinate" double precision, "srid" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointn"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointn"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointn"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointn"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointonsurface"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointonsurface"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointonsurface"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointonsurface"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_points"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_points"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_points"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_points"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointz"("xcoordinate" double precision, "ycoordinate" double precision, "zcoordinate" double precision, "srid" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointz"("xcoordinate" double precision, "ycoordinate" double precision, "zcoordinate" double precision, "srid" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointz"("xcoordinate" double precision, "ycoordinate" double precision, "zcoordinate" double precision, "srid" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointz"("xcoordinate" double precision, "ycoordinate" double precision, "zcoordinate" double precision, "srid" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_pointzm"("xcoordinate" double precision, "ycoordinate" double precision, "zcoordinate" double precision, "mcoordinate" double precision, "srid" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_pointzm"("xcoordinate" double precision, "ycoordinate" double precision, "zcoordinate" double precision, "mcoordinate" double precision, "srid" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_pointzm"("xcoordinate" double precision, "ycoordinate" double precision, "zcoordinate" double precision, "mcoordinate" double precision, "srid" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_pointzm"("xcoordinate" double precision, "ycoordinate" double precision, "zcoordinate" double precision, "mcoordinate" double precision, "srid" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polyfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polyfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_polyfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polyfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polyfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polyfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_polyfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polyfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polyfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polyfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_polyfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polyfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polyfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polyfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_polyfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polyfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polygon"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polygon"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_polygon"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polygon"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polygonfromtext"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polygonfromtext"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_polygonfromtext"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polygonfromtext"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polygonfromtext"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polygonfromtext"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_polygonfromtext"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polygonfromtext"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polygonfromwkb"("bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polygonfromwkb"("bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_polygonfromwkb"("bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polygonfromwkb"("bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polygonfromwkb"("bytea", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polygonfromwkb"("bytea", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_polygonfromwkb"("bytea", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polygonfromwkb"("bytea", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polygonize"("public"."geometry"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polygonize"("public"."geometry"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."st_polygonize"("public"."geometry"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polygonize"("public"."geometry"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_project"("geog" "public"."geography", "distance" double precision, "azimuth" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_project"("geog" "public"."geography", "distance" double precision, "azimuth" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_project"("geog" "public"."geography", "distance" double precision, "azimuth" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_project"("geog" "public"."geography", "distance" double precision, "azimuth" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_quantizecoordinates"("g" "public"."geometry", "prec_x" integer, "prec_y" integer, "prec_z" integer, "prec_m" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_quantizecoordinates"("g" "public"."geometry", "prec_x" integer, "prec_y" integer, "prec_z" integer, "prec_m" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_quantizecoordinates"("g" "public"."geometry", "prec_x" integer, "prec_y" integer, "prec_z" integer, "prec_m" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_quantizecoordinates"("g" "public"."geometry", "prec_x" integer, "prec_y" integer, "prec_z" integer, "prec_m" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_reduceprecision"("geom" "public"."geometry", "gridsize" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_reduceprecision"("geom" "public"."geometry", "gridsize" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_reduceprecision"("geom" "public"."geometry", "gridsize" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_reduceprecision"("geom" "public"."geometry", "gridsize" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_relate"("geom1" "public"."geometry", "geom2" "public"."geometry", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_relatematch"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_relatematch"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_relatematch"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_relatematch"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_removepoint"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_removepoint"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_removepoint"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_removepoint"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_removerepeatedpoints"("geom" "public"."geometry", "tolerance" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_removerepeatedpoints"("geom" "public"."geometry", "tolerance" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_removerepeatedpoints"("geom" "public"."geometry", "tolerance" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_removerepeatedpoints"("geom" "public"."geometry", "tolerance" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_reverse"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_reverse"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_reverse"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_reverse"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision, "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision, "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision, "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision, "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_rotate"("public"."geometry", double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_rotatex"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_rotatex"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_rotatex"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_rotatex"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_rotatey"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_rotatey"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_rotatey"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_rotatey"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_rotatez"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_rotatez"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_rotatez"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_rotatez"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", "public"."geometry", "origin" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", "public"."geometry", "origin" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", "public"."geometry", "origin" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", "public"."geometry", "origin" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_scale"("public"."geometry", double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_scroll"("public"."geometry", "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_scroll"("public"."geometry", "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_scroll"("public"."geometry", "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_scroll"("public"."geometry", "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_segmentize"("geog" "public"."geography", "max_segment_length" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_segmentize"("geog" "public"."geography", "max_segment_length" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_segmentize"("geog" "public"."geography", "max_segment_length" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_segmentize"("geog" "public"."geography", "max_segment_length" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_segmentize"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_segmentize"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_segmentize"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_segmentize"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_seteffectivearea"("public"."geometry", double precision, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_seteffectivearea"("public"."geometry", double precision, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_seteffectivearea"("public"."geometry", double precision, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_seteffectivearea"("public"."geometry", double precision, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_setpoint"("public"."geometry", integer, "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_setpoint"("public"."geometry", integer, "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_setpoint"("public"."geometry", integer, "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_setpoint"("public"."geometry", integer, "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_setsrid"("geog" "public"."geography", "srid" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_setsrid"("geog" "public"."geography", "srid" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_setsrid"("geog" "public"."geography", "srid" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_setsrid"("geog" "public"."geography", "srid" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_setsrid"("geom" "public"."geometry", "srid" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_setsrid"("geom" "public"."geometry", "srid" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_setsrid"("geom" "public"."geometry", "srid" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_setsrid"("geom" "public"."geometry", "srid" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_sharedpaths"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_sharedpaths"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_sharedpaths"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_sharedpaths"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_shiftlongitude"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_shiftlongitude"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_shiftlongitude"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_shiftlongitude"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_shortestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_shortestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_shortestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_shortestline"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_simplify"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_simplify"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_simplify"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_simplify"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_simplify"("public"."geometry", double precision, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_simplify"("public"."geometry", double precision, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_simplify"("public"."geometry", double precision, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_simplify"("public"."geometry", double precision, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_simplifypolygonhull"("geom" "public"."geometry", "vertex_fraction" double precision, "is_outer" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_simplifypolygonhull"("geom" "public"."geometry", "vertex_fraction" double precision, "is_outer" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_simplifypolygonhull"("geom" "public"."geometry", "vertex_fraction" double precision, "is_outer" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_simplifypolygonhull"("geom" "public"."geometry", "vertex_fraction" double precision, "is_outer" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_simplifypreservetopology"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_simplifypreservetopology"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_simplifypreservetopology"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_simplifypreservetopology"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_simplifyvw"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_simplifyvw"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_simplifyvw"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_simplifyvw"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_snap"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_snap"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_snap"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_snap"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision, double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision, double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision, double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("public"."geometry", double precision, double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_snaptogrid"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision, double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision, double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision, double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_snaptogrid"("geom1" "public"."geometry", "geom2" "public"."geometry", double precision, double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_split"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_split"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_split"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_split"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_square"("size" double precision, "cell_i" integer, "cell_j" integer, "origin" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_square"("size" double precision, "cell_i" integer, "cell_j" integer, "origin" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_square"("size" double precision, "cell_i" integer, "cell_j" integer, "origin" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_square"("size" double precision, "cell_i" integer, "cell_j" integer, "origin" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_squaregrid"("size" double precision, "bounds" "public"."geometry", OUT "geom" "public"."geometry", OUT "i" integer, OUT "j" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_squaregrid"("size" double precision, "bounds" "public"."geometry", OUT "geom" "public"."geometry", OUT "i" integer, OUT "j" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_squaregrid"("size" double precision, "bounds" "public"."geometry", OUT "geom" "public"."geometry", OUT "i" integer, OUT "j" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_squaregrid"("size" double precision, "bounds" "public"."geometry", OUT "geom" "public"."geometry", OUT "i" integer, OUT "j" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_srid"("geog" "public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_srid"("geog" "public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_srid"("geog" "public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_srid"("geog" "public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_srid"("geom" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_srid"("geom" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_srid"("geom" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_srid"("geom" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_startpoint"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_startpoint"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_startpoint"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_startpoint"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_subdivide"("geom" "public"."geometry", "maxvertices" integer, "gridsize" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_subdivide"("geom" "public"."geometry", "maxvertices" integer, "gridsize" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_subdivide"("geom" "public"."geometry", "maxvertices" integer, "gridsize" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_subdivide"("geom" "public"."geometry", "maxvertices" integer, "gridsize" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_summary"("public"."geography") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_summary"("public"."geography") TO "anon";
GRANT ALL ON FUNCTION "public"."st_summary"("public"."geography") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_summary"("public"."geography") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_summary"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_summary"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_summary"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_summary"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_swapordinates"("geom" "public"."geometry", "ords" "cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_swapordinates"("geom" "public"."geometry", "ords" "cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."st_swapordinates"("geom" "public"."geometry", "ords" "cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_swapordinates"("geom" "public"."geometry", "ords" "cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_symdifference"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_symdifference"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_symdifference"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_symdifference"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_symmetricdifference"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_symmetricdifference"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_symmetricdifference"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_symmetricdifference"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_tileenvelope"("zoom" integer, "x" integer, "y" integer, "bounds" "public"."geometry", "margin" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_tileenvelope"("zoom" integer, "x" integer, "y" integer, "bounds" "public"."geometry", "margin" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_tileenvelope"("zoom" integer, "x" integer, "y" integer, "bounds" "public"."geometry", "margin" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_tileenvelope"("zoom" integer, "x" integer, "y" integer, "bounds" "public"."geometry", "margin" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_touches"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_touches"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_touches"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_touches"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_transform"("public"."geometry", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_transform"("public"."geometry", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_transform"("public"."geometry", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_transform"("public"."geometry", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "to_proj" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "to_proj" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "to_proj" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "to_proj" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "from_proj" "text", "to_srid" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "from_proj" "text", "to_srid" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "from_proj" "text", "to_srid" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "from_proj" "text", "to_srid" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "from_proj" "text", "to_proj" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "from_proj" "text", "to_proj" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "from_proj" "text", "to_proj" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_transform"("geom" "public"."geometry", "from_proj" "text", "to_proj" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_translate"("public"."geometry", double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_translate"("public"."geometry", double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_translate"("public"."geometry", double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_translate"("public"."geometry", double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_translate"("public"."geometry", double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_translate"("public"."geometry", double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_translate"("public"."geometry", double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_translate"("public"."geometry", double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_transscale"("public"."geometry", double precision, double precision, double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_transscale"("public"."geometry", double precision, double precision, double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_transscale"("public"."geometry", double precision, double precision, double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_transscale"("public"."geometry", double precision, double precision, double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_triangulatepolygon"("g1" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_triangulatepolygon"("g1" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_triangulatepolygon"("g1" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_triangulatepolygon"("g1" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_unaryunion"("public"."geometry", "gridsize" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_unaryunion"("public"."geometry", "gridsize" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_unaryunion"("public"."geometry", "gridsize" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_unaryunion"("public"."geometry", "gridsize" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_union"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_union"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_union"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_union"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_union"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_union"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_union"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_union"("geom1" "public"."geometry", "geom2" "public"."geometry", "gridsize" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_voronoilines"("g1" "public"."geometry", "tolerance" double precision, "extend_to" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_voronoilines"("g1" "public"."geometry", "tolerance" double precision, "extend_to" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_voronoilines"("g1" "public"."geometry", "tolerance" double precision, "extend_to" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_voronoilines"("g1" "public"."geometry", "tolerance" double precision, "extend_to" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_voronoipolygons"("g1" "public"."geometry", "tolerance" double precision, "extend_to" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_voronoipolygons"("g1" "public"."geometry", "tolerance" double precision, "extend_to" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_voronoipolygons"("g1" "public"."geometry", "tolerance" double precision, "extend_to" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_voronoipolygons"("g1" "public"."geometry", "tolerance" double precision, "extend_to" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_within"("geom1" "public"."geometry", "geom2" "public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_wkbtosql"("wkb" "bytea") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_wkbtosql"("wkb" "bytea") TO "anon";
GRANT ALL ON FUNCTION "public"."st_wkbtosql"("wkb" "bytea") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_wkbtosql"("wkb" "bytea") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_wkttosql"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_wkttosql"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_wkttosql"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_wkttosql"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_wrapx"("geom" "public"."geometry", "wrap" double precision, "move" double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_wrapx"("geom" "public"."geometry", "wrap" double precision, "move" double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_wrapx"("geom" "public"."geometry", "wrap" double precision, "move" double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_wrapx"("geom" "public"."geometry", "wrap" double precision, "move" double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_x"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_x"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_x"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_x"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_xmax"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_xmax"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."st_xmax"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_xmax"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_xmin"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_xmin"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."st_xmin"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_xmin"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_y"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_y"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_y"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_y"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_ymax"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_ymax"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."st_ymax"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_ymax"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_ymin"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_ymin"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."st_ymin"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_ymin"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_z"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_z"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_z"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_z"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_zmax"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_zmax"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."st_zmax"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_zmax"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_zmflag"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_zmflag"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_zmflag"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_zmflag"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_zmin"("public"."box3d") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_zmin"("public"."box3d") TO "anon";
GRANT ALL ON FUNCTION "public"."st_zmin"("public"."box3d") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_zmin"("public"."box3d") TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."unlockrows"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."unlockrows"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."unlockrows"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."unlockrows"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."updategeometrysrid"(character varying, character varying, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"(character varying, character varying, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"(character varying, character varying, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"(character varying, character varying, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."updategeometrysrid"(character varying, character varying, character varying, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"(character varying, character varying, character varying, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"(character varying, character varying, character varying, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"(character varying, character varying, character varying, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."updategeometrysrid"("catalogn_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid_in" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"("catalogn_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid_in" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"("catalogn_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid_in" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."updategeometrysrid"("catalogn_name" character varying, "schema_name" character varying, "table_name" character varying, "column_name" character varying, "new_srid_in" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "anon";
GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "anon";
GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "service_role";



GRANT ALL ON FUNCTION "staging"."create_component"("p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_low_threshold" numeric, "p_current_quantity" numeric) TO "anon";
GRANT ALL ON FUNCTION "staging"."create_component"("p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_low_threshold" numeric, "p_current_quantity" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."create_component"("p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_low_threshold" numeric, "p_current_quantity" numeric) TO "service_role";



GRANT ALL ON FUNCTION "staging"."create_customer_order"("p_order_data" "jsonb", "p_ordered_items_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."create_customer_order"("p_order_data" "jsonb", "p_ordered_items_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."create_customer_order"("p_order_data" "jsonb", "p_ordered_items_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."create_ingredient"("p_franchise_id" integer, "p_zorgo_ingredient_id" integer, "p_is_processed" boolean, "p_constituents_data" "jsonb", "p_location_id" integer, "p_current_quantity" numeric, "p_low_threshold" numeric, "p_price_per_unit" numeric, "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "staging"."create_ingredient"("p_franchise_id" integer, "p_zorgo_ingredient_id" integer, "p_is_processed" boolean, "p_constituents_data" "jsonb", "p_location_id" integer, "p_current_quantity" numeric, "p_low_threshold" numeric, "p_price_per_unit" numeric, "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."create_ingredient"("p_franchise_id" integer, "p_zorgo_ingredient_id" integer, "p_is_processed" boolean, "p_constituents_data" "jsonb", "p_location_id" integer, "p_current_quantity" numeric, "p_low_threshold" numeric, "p_price_per_unit" numeric, "p_notes" "text") TO "service_role";



GRANT ALL ON FUNCTION "staging"."create_items"("p_items_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."create_items"("p_items_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."create_items"("p_items_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."create_order_from_temp"("p_temporary_order_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."create_order_from_temp"("p_temporary_order_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."create_order_from_temp"("p_temporary_order_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."create_supplier"("p_supplier_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."create_supplier"("p_supplier_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."create_supplier"("p_supplier_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."create_supplier_order"("p_location_id" integer, "p_supplier_id" integer, "p_status_id" integer, "p_order_items_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."create_supplier_order"("p_location_id" integer, "p_supplier_id" integer, "p_status_id" integer, "p_order_items_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."create_supplier_order"("p_location_id" integer, "p_supplier_id" integer, "p_status_id" integer, "p_order_items_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."delete_component"("p_component_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."delete_component"("p_component_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."delete_component"("p_component_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."delete_item"("p_base_item_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."delete_item"("p_base_item_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."delete_item"("p_base_item_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text") TO "service_role";



GRANT ALL ON FUNCTION "staging"."queue_user_vector"() TO "anon";
GRANT ALL ON FUNCTION "staging"."queue_user_vector"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."queue_user_vector"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."search_item_similarity"("p_user_vector" "public"."vector", "p_item_id" bigint) TO "anon";
GRANT ALL ON FUNCTION "staging"."search_item_similarity"("p_user_vector" "public"."vector", "p_item_id" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."search_item_similarity"("p_user_vector" "public"."vector", "p_item_id" bigint) TO "service_role";



GRANT ALL ON FUNCTION "staging"."touch_ingredient_metadata"() TO "anon";
GRANT ALL ON FUNCTION "staging"."touch_ingredient_metadata"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."touch_ingredient_metadata"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."touch_ingredient_vectors"() TO "anon";
GRANT ALL ON FUNCTION "staging"."touch_ingredient_vectors"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."touch_ingredient_vectors"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."update_component"("p_component_id" integer, "p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_current_quantity" numeric, "p_low_threshold" numeric) TO "anon";
GRANT ALL ON FUNCTION "staging"."update_component"("p_component_id" integer, "p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_current_quantity" numeric, "p_low_threshold" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."update_component"("p_component_id" integer, "p_component_data" "jsonb", "p_ingredients_data" "jsonb", "p_location_id" integer, "p_is_stored_in_container" boolean, "p_quantity_per_container" numeric, "p_current_quantity" numeric, "p_low_threshold" numeric) TO "service_role";



GRANT ALL ON FUNCTION "staging"."update_ingredient"("p_ingredient_id" integer, "p_ingredient_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."update_ingredient"("p_ingredient_id" integer, "p_ingredient_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."update_ingredient"("p_ingredient_id" integer, "p_ingredient_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."update_item"("p_base_item_id" integer, "p_item_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."update_item"("p_base_item_id" integer, "p_item_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."update_item"("p_base_item_id" integer, "p_item_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."update_meta_vector_trigger_function"() TO "anon";
GRANT ALL ON FUNCTION "staging"."update_meta_vector_trigger_function"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."update_meta_vector_trigger_function"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."update_supplier"("p_supplier_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."update_supplier"("p_supplier_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."update_supplier"("p_supplier_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "staging"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."update_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_3dextent"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_3dextent"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_3dextent"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_3dextent"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement", boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement", boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement", boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement", boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement", boolean, "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement", boolean, "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement", boolean, "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asflatgeobuf"("anyelement", boolean, "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgeobuf"("anyelement") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgeobuf"("anyelement") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgeobuf"("anyelement") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgeobuf"("anyelement") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asgeobuf"("anyelement", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asgeobuf"("anyelement", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asgeobuf"("anyelement", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asgeobuf"("anyelement", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer, "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer, "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer, "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer, "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer, "text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer, "text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer, "text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_asmvt"("anyelement", "text", integer, "text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_clusterintersecting"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_clusterintersecting"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_clusterintersecting"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_clusterintersecting"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_clusterwithin"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_clusterwithin"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_clusterwithin"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_clusterwithin"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."st_collect"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_collect"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_collect"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_collect"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_extent"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_extent"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_extent"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_extent"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_makeline"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_makeline"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_makeline"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_makeline"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_memcollect"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_memcollect"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_memcollect"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_memcollect"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_memunion"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_memunion"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_memunion"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_memunion"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_polygonize"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_polygonize"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_polygonize"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_polygonize"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry") TO "postgres";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry") TO "anon";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry") TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry") TO "service_role";



GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry", double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry", double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry", double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."st_union"("public"."geometry", double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "service_role";


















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



GRANT ALL ON TABLE "staging"."base_items" TO "anon";
GRANT ALL ON TABLE "staging"."base_items" TO "authenticated";
GRANT ALL ON TABLE "staging"."base_items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."bundled_items" TO "anon";
GRANT ALL ON TABLE "staging"."bundled_items" TO "authenticated";
GRANT ALL ON TABLE "staging"."bundled_items" TO "service_role";



GRANT ALL ON TABLE "staging"."categories" TO "anon";
GRANT ALL ON TABLE "staging"."categories" TO "authenticated";
GRANT ALL ON TABLE "staging"."categories" TO "service_role";



GRANT ALL ON TABLE "staging"."ingredient_categories" TO "anon";
GRANT ALL ON TABLE "staging"."ingredient_categories" TO "authenticated";
GRANT ALL ON TABLE "staging"."ingredient_categories" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq1" TO "anon";
GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq1" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq1" TO "service_role";



GRANT ALL ON TABLE "staging"."component_containers" TO "anon";
GRANT ALL ON TABLE "staging"."component_containers" TO "authenticated";
GRANT ALL ON TABLE "staging"."component_containers" TO "service_role";



GRANT ALL ON TABLE "staging"."component_ingredients" TO "anon";
GRANT ALL ON TABLE "staging"."component_ingredients" TO "authenticated";
GRANT ALL ON TABLE "staging"."component_ingredients" TO "service_role";



GRANT ALL ON TABLE "staging"."component_transactions" TO "anon";
GRANT ALL ON TABLE "staging"."component_transactions" TO "authenticated";
GRANT ALL ON TABLE "staging"."component_transactions" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."component_transactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."component_transactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."component_transactions_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."component_types" TO "anon";
GRANT ALL ON TABLE "staging"."component_types" TO "authenticated";
GRANT ALL ON TABLE "staging"."component_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."component_types_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."component_types_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."component_types_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."components" TO "anon";
GRANT ALL ON TABLE "staging"."components" TO "authenticated";
GRANT ALL ON TABLE "staging"."components" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."components_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."components_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."components_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."container_types" TO "anon";
GRANT ALL ON TABLE "staging"."container_types" TO "authenticated";
GRANT ALL ON TABLE "staging"."container_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."container_types_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."container_types_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."container_types_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."containers" TO "anon";
GRANT ALL ON TABLE "staging"."containers" TO "authenticated";
GRANT ALL ON TABLE "staging"."containers" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."containers_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."containers_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."containers_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."contextual_update_queue" TO "anon";
GRANT ALL ON TABLE "staging"."contextual_update_queue" TO "authenticated";
GRANT ALL ON TABLE "staging"."contextual_update_queue" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."contextual_update_queue_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."contextual_update_queue_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."contextual_update_queue_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."customers" TO "anon";
GRANT ALL ON TABLE "staging"."customers" TO "authenticated";
GRANT ALL ON TABLE "staging"."customers" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."customers_customer_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."customers_customer_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."customers_customer_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."dashboard_layouts" TO "anon";
GRANT ALL ON TABLE "staging"."dashboard_layouts" TO "authenticated";
GRANT ALL ON TABLE "staging"."dashboard_layouts" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."dashboard_layouts_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."dashboard_layouts_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."dashboard_layouts_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."dashboard_widgets" TO "anon";
GRANT ALL ON TABLE "staging"."dashboard_widgets" TO "authenticated";
GRANT ALL ON TABLE "staging"."dashboard_widgets" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."dashboard_widgets_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."dashboard_widgets_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."dashboard_widgets_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."employee_role_assignments" TO "anon";
GRANT ALL ON TABLE "staging"."employee_role_assignments" TO "authenticated";
GRANT ALL ON TABLE "staging"."employee_role_assignments" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."employee_role_assignments_assignment_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."employee_role_assignments_assignment_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."employee_role_assignments_assignment_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."employee_roles" TO "anon";
GRANT ALL ON TABLE "staging"."employee_roles" TO "authenticated";
GRANT ALL ON TABLE "staging"."employee_roles" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."employee_roles_role_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."employee_roles_role_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."employee_roles_role_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."employee_shifts" TO "anon";
GRANT ALL ON TABLE "staging"."employee_shifts" TO "authenticated";
GRANT ALL ON TABLE "staging"."employee_shifts" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."employee_shifts_employee_shift_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."employee_shifts_employee_shift_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."employee_shifts_employee_shift_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."employees" TO "anon";
GRANT ALL ON TABLE "staging"."employees" TO "authenticated";
GRANT ALL ON TABLE "staging"."employees" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."employees_employee_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."employees_employee_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."employees_employee_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."franchises" TO "anon";
GRANT ALL ON TABLE "staging"."franchises" TO "authenticated";
GRANT ALL ON TABLE "staging"."franchises" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."franchise_franchise_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."franchise_franchise_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."franchise_franchise_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."franchise_order_details_view" TO "anon";
GRANT ALL ON TABLE "staging"."franchise_order_details_view" TO "authenticated";
GRANT ALL ON TABLE "staging"."franchise_order_details_view" TO "service_role";



GRANT ALL ON TABLE "staging"."ingredient_constituents" TO "anon";
GRANT ALL ON TABLE "staging"."ingredient_constituents" TO "authenticated";
GRANT ALL ON TABLE "staging"."ingredient_constituents" TO "service_role";



GRANT ALL ON TABLE "staging"."ingredient_metadata" TO "anon";
GRANT ALL ON TABLE "staging"."ingredient_metadata" TO "authenticated";
GRANT ALL ON TABLE "staging"."ingredient_metadata" TO "service_role";



GRANT ALL ON TABLE "staging"."ingredient_transactions" TO "anon";
GRANT ALL ON TABLE "staging"."ingredient_transactions" TO "authenticated";
GRANT ALL ON TABLE "staging"."ingredient_transactions" TO "service_role";



GRANT ALL ON TABLE "staging"."ingredient_vectors" TO "anon";
GRANT ALL ON TABLE "staging"."ingredient_vectors" TO "authenticated";
GRANT ALL ON TABLE "staging"."ingredient_vectors" TO "service_role";



GRANT ALL ON TABLE "staging"."ingredients" TO "anon";
GRANT ALL ON TABLE "staging"."ingredients" TO "authenticated";
GRANT ALL ON TABLE "staging"."ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."ingredients_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."ingredients_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."ingredients_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."inventory_transaction_types" TO "anon";
GRANT ALL ON TABLE "staging"."inventory_transaction_types" TO "authenticated";
GRANT ALL ON TABLE "staging"."inventory_transaction_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."inventory_transaction_types_transaction_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."inventory_transaction_types_transaction_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."inventory_transaction_types_transaction_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."inventory_transactions" TO "anon";
GRANT ALL ON TABLE "staging"."inventory_transactions" TO "authenticated";
GRANT ALL ON TABLE "staging"."inventory_transactions" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."inventory_transactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."inventory_transactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."inventory_transactions_id_seq" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."inventory_transactions_inventory_transaction_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."inventory_transactions_inventory_transaction_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."inventory_transactions_inventory_transaction_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."item_components" TO "anon";
GRANT ALL ON TABLE "staging"."item_components" TO "authenticated";
GRANT ALL ON TABLE "staging"."item_components" TO "service_role";



GRANT ALL ON TABLE "staging"."item_flavor_vectors" TO "anon";
GRANT ALL ON TABLE "staging"."item_flavor_vectors" TO "authenticated";
GRANT ALL ON TABLE "staging"."item_flavor_vectors" TO "service_role";



GRANT ALL ON TABLE "staging"."item_rule_options" TO "anon";
GRANT ALL ON TABLE "staging"."item_rule_options" TO "authenticated";
GRANT ALL ON TABLE "staging"."item_rule_options" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."item_rule_options_option_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."item_rule_options_option_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."item_rule_options_option_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."item_rules" TO "anon";
GRANT ALL ON TABLE "staging"."item_rules" TO "authenticated";
GRANT ALL ON TABLE "staging"."item_rules" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."item_rules_rule_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."item_rules_rule_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."item_rules_rule_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."item_statuses" TO "anon";
GRANT ALL ON TABLE "staging"."item_statuses" TO "authenticated";
GRANT ALL ON TABLE "staging"."item_statuses" TO "service_role";



GRANT ALL ON TABLE "staging"."items" TO "anon";
GRANT ALL ON TABLE "staging"."items" TO "authenticated";
GRANT ALL ON TABLE "staging"."items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."items_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."items_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."items_item_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."location_components" TO "anon";
GRANT ALL ON TABLE "staging"."location_components" TO "authenticated";
GRANT ALL ON TABLE "staging"."location_components" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."location_components_location_component_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."location_components_location_component_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."location_components_location_component_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."location_ingredients" TO "anon";
GRANT ALL ON TABLE "staging"."location_ingredients" TO "authenticated";
GRANT ALL ON TABLE "staging"."location_ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."locations" TO "anon";
GRANT ALL ON TABLE "staging"."locations" TO "authenticated";
GRANT ALL ON TABLE "staging"."locations" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."locations_location_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."locations_location_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."locations_location_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."order_item_details" TO "anon";
GRANT ALL ON TABLE "staging"."order_item_details" TO "authenticated";
GRANT ALL ON TABLE "staging"."order_item_details" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."order_items" TO "anon";
GRANT ALL ON TABLE "staging"."order_items" TO "authenticated";
GRANT ALL ON TABLE "staging"."order_items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_items_order_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_items_order_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_items_order_item_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."order_methods" TO "anon";
GRANT ALL ON TABLE "staging"."order_methods" TO "authenticated";
GRANT ALL ON TABLE "staging"."order_methods" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_methods_method_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_methods_method_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_methods_method_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."order_statuses" TO "anon";
GRANT ALL ON TABLE "staging"."order_statuses" TO "authenticated";
GRANT ALL ON TABLE "staging"."order_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_statuses_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_statuses_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_statuses_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."order_types" TO "anon";
GRANT ALL ON TABLE "staging"."order_types" TO "authenticated";
GRANT ALL ON TABLE "staging"."order_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_types_order_type_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_types_order_type_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_types_order_type_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."orders" TO "anon";
GRANT ALL ON TABLE "staging"."orders" TO "authenticated";
GRANT ALL ON TABLE "staging"."orders" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."orders_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."orders_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."orders_order_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."print_jobs" TO "anon";
GRANT ALL ON TABLE "staging"."print_jobs" TO "authenticated";
GRANT ALL ON TABLE "staging"."print_jobs" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."print_jobs_print_job_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."print_jobs_print_job_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."print_jobs_print_job_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."promotion_types" TO "anon";
GRANT ALL ON TABLE "staging"."promotion_types" TO "authenticated";
GRANT ALL ON TABLE "staging"."promotion_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."promotions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."promotions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."promotions_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."promotions" TO "anon";
GRANT ALL ON TABLE "staging"."promotions" TO "authenticated";
GRANT ALL ON TABLE "staging"."promotions" TO "service_role";



GRANT ALL ON TABLE "staging"."receipt_components" TO "anon";
GRANT ALL ON TABLE "staging"."receipt_components" TO "authenticated";
GRANT ALL ON TABLE "staging"."receipt_components" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."receipt_components_component_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."receipt_components_component_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."receipt_components_component_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."receipt_layout" TO "anon";
GRANT ALL ON TABLE "staging"."receipt_layout" TO "authenticated";
GRANT ALL ON TABLE "staging"."receipt_layout" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."receipt_layout_layout_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."receipt_layout_layout_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."receipt_layout_layout_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."receipt_templates" TO "anon";
GRANT ALL ON TABLE "staging"."receipt_templates" TO "authenticated";
GRANT ALL ON TABLE "staging"."receipt_templates" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."receipt_templates_template_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."receipt_templates_template_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."receipt_templates_template_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."recommendation_computation_queue" TO "anon";
GRANT ALL ON TABLE "staging"."recommendation_computation_queue" TO "authenticated";
GRANT ALL ON TABLE "staging"."recommendation_computation_queue" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."recommendation_computation_queue_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."recommendation_computation_queue_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."recommendation_computation_queue_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."work_periods" TO "anon";
GRANT ALL ON TABLE "staging"."work_periods" TO "authenticated";
GRANT ALL ON TABLE "staging"."work_periods" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."shift_blocks_block_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."shift_blocks_block_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."shift_blocks_block_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."shift_statuses" TO "anon";
GRANT ALL ON TABLE "staging"."shift_statuses" TO "authenticated";
GRANT ALL ON TABLE "staging"."shift_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."shift_statuses_shift_status_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."shift_statuses_shift_status_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."shift_statuses_shift_status_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."shifts" TO "anon";
GRANT ALL ON TABLE "staging"."shifts" TO "authenticated";
GRANT ALL ON TABLE "staging"."shifts" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."shifts_shift_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."shifts_shift_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."shifts_shift_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."spatial_ref_sys" TO "anon";
GRANT ALL ON TABLE "staging"."spatial_ref_sys" TO "authenticated";
GRANT ALL ON TABLE "staging"."spatial_ref_sys" TO "service_role";



GRANT ALL ON TABLE "staging"."supplier_order_items" TO "anon";
GRANT ALL ON TABLE "staging"."supplier_order_items" TO "authenticated";
GRANT ALL ON TABLE "staging"."supplier_order_items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."supplier_order_items_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."supplier_order_items_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."supplier_order_items_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."supplier_order_statuses" TO "anon";
GRANT ALL ON TABLE "staging"."supplier_order_statuses" TO "authenticated";
GRANT ALL ON TABLE "staging"."supplier_order_statuses" TO "service_role";



GRANT ALL ON TABLE "staging"."supplier_orders" TO "anon";
GRANT ALL ON TABLE "staging"."supplier_orders" TO "authenticated";
GRANT ALL ON TABLE "staging"."supplier_orders" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."supplier_orders_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."supplier_orders_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."supplier_orders_id_seq" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."supplier_status_supplier_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."supplier_status_supplier_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."supplier_status_supplier_order_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."suppliers" TO "anon";
GRANT ALL ON TABLE "staging"."suppliers" TO "authenticated";
GRANT ALL ON TABLE "staging"."suppliers" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."suppliers_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."suppliers_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."suppliers_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."temporary_orders" TO "anon";
GRANT ALL ON TABLE "staging"."temporary_orders" TO "authenticated";
GRANT ALL ON TABLE "staging"."temporary_orders" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."temporary_orders_temporary_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."temporary_orders_temporary_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."temporary_orders_temporary_order_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."user_interactions" TO "anon";
GRANT ALL ON TABLE "staging"."user_interactions" TO "authenticated";
GRANT ALL ON TABLE "staging"."user_interactions" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."user_interactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."user_interactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."user_interactions_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."user_settings" TO "anon";
GRANT ALL ON TABLE "staging"."user_settings" TO "authenticated";
GRANT ALL ON TABLE "staging"."user_settings" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."user_settings_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."user_settings_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."user_settings_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."user_taste_clouds" TO "anon";
GRANT ALL ON TABLE "staging"."user_taste_clouds" TO "authenticated";
GRANT ALL ON TABLE "staging"."user_taste_clouds" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."user_taste_personalities" TO "anon";
GRANT ALL ON TABLE "staging"."user_taste_personalities" TO "authenticated";
GRANT ALL ON TABLE "staging"."user_taste_personalities" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."user_taste_personalities_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."user_taste_personalities_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."user_taste_personalities_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."user_taste_vectors" TO "anon";
GRANT ALL ON TABLE "staging"."user_taste_vectors" TO "authenticated";
GRANT ALL ON TABLE "staging"."user_taste_vectors" TO "service_role";



GRANT ALL ON TABLE "staging"."vector_generation_queue" TO "anon";
GRANT ALL ON TABLE "staging"."vector_generation_queue" TO "authenticated";
GRANT ALL ON TABLE "staging"."vector_generation_queue" TO "service_role";



GRANT ALL ON TABLE "staging"."vector_similarity_cache" TO "anon";
GRANT ALL ON TABLE "staging"."vector_similarity_cache" TO "authenticated";
GRANT ALL ON TABLE "staging"."vector_similarity_cache" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."vector_similarity_cache_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."vector_similarity_cache_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."vector_similarity_cache_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."zorgo_ingredients" TO "anon";
GRANT ALL ON TABLE "staging"."zorgo_ingredients" TO "authenticated";
GRANT ALL ON TABLE "staging"."zorgo_ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."zorgo_ingredients_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."zorgo_ingredients_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."zorgo_ingredients_id_seq" TO "service_role";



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






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON SEQUENCES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON SEQUENCES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON SEQUENCES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON SEQUENCES  TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON FUNCTIONS  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON FUNCTIONS  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON FUNCTIONS  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON FUNCTIONS  TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON TABLES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON TABLES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON TABLES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON TABLES  TO "service_role";





















