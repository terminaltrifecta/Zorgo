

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


CREATE SCHEMA IF NOT EXISTS "staging";


ALTER SCHEMA "staging" OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_1"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (1, 1, 'Carne Asada Taco', CURRENT_TIMESTAMP, 3, 6),
    (2, 1, 'Chicken Taco', CURRENT_TIMESTAMP, 3, 6),
    (3, 1, 'Breakfast Burrito #1', CURRENT_TIMESTAMP, 3, 1),
    (4, 1, 'Breakfast Burrito #2', CURRENT_TIMESTAMP, 3, 1),
    (5, 1, 'Breakfast Burrito #3', CURRENT_TIMESTAMP, 3, 1),
    (6, 1, 'Huevos Rancheros', CURRENT_TIMESTAMP, 3, 1),
    (7, 1, 'California Burrito', CURRENT_TIMESTAMP, 3, 2),
    (8, 1, 'Chicken Fajitas Burrito', CURRENT_TIMESTAMP, 3, 2),
    (9, 1, 'Carne Asada Burrito', CURRENT_TIMESTAMP, 3, 2),
    (10, 1, 'Grilled Vegetables Burrito', CURRENT_TIMESTAMP, 3, 2);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_1"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_2"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (11, 1, 'Beef and Cheese Burrito', CURRENT_TIMESTAMP, 3, 2),
    (12, 1, 'California Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (13, 1, 'Chicken Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (14, 1, 'BBQ Chicken Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (15, 1, 'Carne Asada Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (16, 1, 'Shrimp Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (17, 1, 'Grilled Chicken Bowl', CURRENT_TIMESTAMP, 3, 4),
    (18, 1, 'Grilled Vegetables Bowl', CURRENT_TIMESTAMP, 3, 4),
    (19, 1, 'Chicken Mole Bowl', CURRENT_TIMESTAMP, 3, 4),
    (20, 1, 'Carne Asada Bowl', CURRENT_TIMESTAMP, 3, 4);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_2"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_3"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (21, 1, 'Chicken Fajitas Bowl', CURRENT_TIMESTAMP, 3, 4),
    (22, 1, 'Taco Salad Bowl', CURRENT_TIMESTAMP, 3, 4),
    (23, 1, 'Meatlovers Taco', CURRENT_TIMESTAMP, 3, 5),
    (24, 1, 'Taco Ranchero', CURRENT_TIMESTAMP, 3, 5),
    (25, 1, 'Quesadilla Ranchera', CURRENT_TIMESTAMP, 3, 5),
    (26, 1, 'Taco Loco', CURRENT_TIMESTAMP, 3, 5),
    (27, 1, 'Taco Campechano', CURRENT_TIMESTAMP, 3, 5),
    (28, 1, 'Veggie Taco', CURRENT_TIMESTAMP, 3, 5),
    (29, 1, 'Ground Beef Taco', CURRENT_TIMESTAMP, 3, 6),
    (30, 1, 'Al Pastor Taco', CURRENT_TIMESTAMP, 3, 6);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_3"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_4"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (31, 1, 'Carnitas Taco', CURRENT_TIMESTAMP, 3, 6),
    (32, 1, 'Suadero Taco', CURRENT_TIMESTAMP, 3, 6),
    (33, 1, 'Chorizo Taco', CURRENT_TIMESTAMP, 3, 6),
    (34, 1, 'Shrimp Tostada', CURRENT_TIMESTAMP, 3, 7),
    (35, 1, 'Shrimp Tacos', CURRENT_TIMESTAMP, 3, 7),
    (36, 1, 'Birria Tacos', CURRENT_TIMESTAMP, 3, 7),
    (37, 1, 'Nacho Supreme', CURRENT_TIMESTAMP, 3, 7),
    (38, 1, 'Crunch Wrap', CURRENT_TIMESTAMP, 3, 7),
    (39, 1, 'Crunch Birria', CURRENT_TIMESTAMP, 3, 7),
    (40, 1, 'Birria Taco Dinner', CURRENT_TIMESTAMP, 3, 7);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_4"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_5"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (41, 1, 'Quesabirria Dinner', CURRENT_TIMESTAMP, 3, 7),
    (42, 1, 'Chicken Tostada', CURRENT_TIMESTAMP, 3, 7),
    (43, 1, 'Asada Fries ', CURRENT_TIMESTAMP, 3, 7),
    (44, 1, 'Chicken Enchiladas', CURRENT_TIMESTAMP, 3, 7),
    (45, 1, 'Combo Dinner', CURRENT_TIMESTAMP, 3, 7),
    (46, 1, 'Tamales Dinner', CURRENT_TIMESTAMP, 3, 7),
    (47, 1, 'Taco Dinner', CURRENT_TIMESTAMP, 3, 7),
    (48, 1, 'Chips & Guacamole', CURRENT_TIMESTAMP, 3, 8),
    (49, 1, 'Chips & Queso', CURRENT_TIMESTAMP, 3, 8),
    (50, 1, 'Choriqueso & Chips', CURRENT_TIMESTAMP, 3, 8);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_5"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_6"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (51, 1, '8 oz Chips & Guacamole', CURRENT_TIMESTAMP, 3, 8),
    (52, 1, '8 oz Chips & Queso', CURRENT_TIMESTAMP, 3, 8),
    (53, 1, '12 oz Chips & Guacamole', CURRENT_TIMESTAMP, 3, 8),
    (54, 1, '12 oz Chips & Queso', CURRENT_TIMESTAMP, 3, 8),
    (55, 1, 'Chips & Salsa', CURRENT_TIMESTAMP, 3, 8),
    (56, 1, 'Side Rice', CURRENT_TIMESTAMP, 3, 8),
    (57, 1, 'Side Beans', CURRENT_TIMESTAMP, 3, 8),
    (58, 1, 'Tres Leches Cake', CURRENT_TIMESTAMP, 3, 9),
    (59, 1, 'Mini Chocolate Cake', CURRENT_TIMESTAMP, 3, 9),
    (60, 1, 'Cheese Cake', CURRENT_TIMESTAMP, 3, 9);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_6"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_7"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (61, 1, 'Tiramisu Cake', CURRENT_TIMESTAMP, 3, 9),
    (62, 1, 'Carrot Cake', CURRENT_TIMESTAMP, 3, 9),
    (63, 1, 'Churros (Soft)', CURRENT_TIMESTAMP, 3, 9),
    (64, 1, 'Rice Pudding', CURRENT_TIMESTAMP, 3, 9),
    (65, 1, 'Street Corn', CURRENT_TIMESTAMP, 3, 9),
    (66, 1, 'Spicy Street Corn', CURRENT_TIMESTAMP, 3, 9),
    (67, 1, 'Mangonada', CURRENT_TIMESTAMP, 3, 9),
    (68, 1, 'Chicken Tamale', CURRENT_TIMESTAMP, 3, 8),
    (69, 1, 'Wings and Fries', CURRENT_TIMESTAMP, 3, 7),
    (70, 1, 'Can Drink', CURRENT_TIMESTAMP, 3, 9);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_7"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_8"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (71, 1, 'Bottle Soda', CURRENT_TIMESTAMP, 3, 9),
    (72, 1, 'Mexican Coca Cola', CURRENT_TIMESTAMP, 3, 9),
    (73, 1, 'Jarritos', CURRENT_TIMESTAMP, 3, 9),
    (74, 1, 'Pork Tamale ', CURRENT_TIMESTAMP, 3, 8),
    (75, 1, 'Small Horchata', CURRENT_TIMESTAMP, 3, 9),
    (76, 1, 'Large Horchata', CURRENT_TIMESTAMP, 3, 9),
    (77, 1, 'Chicken Fajitas', CURRENT_TIMESTAMP, 3, 7);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_8"() OWNER TO "postgres";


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

SET default_tablespace = '';

SET default_table_access_method = "heap";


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
    "bundle_id" bigint NOT NULL,
    "included_item_id" integer NOT NULL,
    "quantity" smallint NOT NULL,
    "id" bigint NOT NULL
);


ALTER TABLE "staging"."bundled_items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."bundled_items_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "staging"."bundled_items_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."bundled_items_id_seq" OWNED BY "staging"."bundled_items"."id";



CREATE TABLE IF NOT EXISTS "staging"."bundles" (
    "bundle_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "price" bigint
);


ALTER TABLE "staging"."bundles" OWNER TO "postgres";


ALTER TABLE "staging"."bundles" ALTER COLUMN "bundle_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."bundles_bundle_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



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
    "stripe_location_id" "text",
    "force_close" boolean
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



ALTER TABLE ONLY "staging"."bundled_items" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."bundled_items_id_seq"'::"regclass");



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



ALTER TABLE ONLY "staging"."item_statuses"
    ADD CONSTRAINT "_status_item_pkey" PRIMARY KEY ("status_id");



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_pkey" PRIMARY KEY ("base_item_id");



ALTER TABLE ONLY "staging"."bundled_items"
    ADD CONSTRAINT "bundled_items_bundle_item_unique" UNIQUE ("bundle_id", "included_item_id");



ALTER TABLE ONLY "staging"."bundled_items"
    ADD CONSTRAINT "bundled_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."bundles"
    ADD CONSTRAINT "bundles_pkey" PRIMARY KEY ("bundle_id");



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



ALTER TABLE ONLY "staging"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "staging"."dashboard_widgets"
    ADD CONSTRAINT "dashboard_widgets_pkey" PRIMARY KEY ("id");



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



CREATE INDEX "idx_user_taste_clouds_centroid" ON "staging"."user_taste_clouds" USING "ivfflat" ("centroid" "public"."vector_cosine_ops") WITH ("lists"='100');



CREATE OR REPLACE TRIGGER "on_contextual_vector_update" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_ingredient_metadata_update" BEFORE UPDATE ON "staging"."ingredient_metadata" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_ingredient_vector_update" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_item_flavor_vector_update" BEFORE UPDATE ON "staging"."item_flavor_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_user_taste_vector_update" BEFORE UPDATE ON "staging"."user_taste_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "trg_queue_user_vector" AFTER INSERT ON "staging"."orders" FOR EACH ROW EXECUTE FUNCTION "staging"."queue_user_vector"();



CREATE OR REPLACE TRIGGER "trg_touch_im" BEFORE UPDATE ON "staging"."ingredient_metadata" FOR EACH ROW EXECUTE FUNCTION "staging"."touch_ingredient_metadata"();



CREATE OR REPLACE TRIGGER "trg_touch_iv" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "staging"."touch_ingredient_vectors"();



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "staging"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "staging"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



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



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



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



CREATE POLICY "Allow authenticated read access" ON "staging"."ingredient_vectors" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated read access" ON "staging"."item_flavor_vectors" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated read access on ingredient metadata" ON "staging"."ingredient_metadata" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Dashboard widgets are viewable by everyone" ON "staging"."dashboard_widgets" FOR SELECT USING (true);



CREATE POLICY "Enable insert for authenticated users only" ON "staging"."categories" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Users can CRUD their own dashboard layouts" ON "staging"."dashboard_layouts" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can CRUD their own settings" ON "staging"."user_settings" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "allow delete for auth on emp shifts" ON "staging"."employee_shifts" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "allow select for franchise on auth" ON "staging"."franchises" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "allow update on emp shifts for auth" ON "staging"."employee_shifts" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



ALTER TABLE "staging"."base_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."bundled_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."bundles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."container_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."customers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."dashboard_layouts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."dashboard_widgets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "delete base items for auth users" ON "staging"."base_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete bundled items for auth users" ON "staging"."bundled_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete bundles for auth users" ON "staging"."bundles" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for auth users" ON "staging"."ingredient_categories" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for authenticated users" ON "staging"."categories" FOR DELETE TO "authenticated" USING (true);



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



CREATE POLICY "insert bundles for auth users" ON "staging"."bundles" FOR INSERT TO "authenticated" WITH CHECK (true);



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



CREATE POLICY "select bundles for auth users" ON "staging"."bundles" FOR SELECT TO "authenticated" USING (true);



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



CREATE POLICY "select locations for auth users" ON "staging"."locations" FOR SELECT USING (true);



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



CREATE POLICY "update bundles for auth users" ON "staging"."bundles" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for auth users" ON "staging"."ingredient_categories" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for authenticated users" ON "staging"."categories" FOR UPDATE TO "authenticated" USING (true);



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



ALTER TABLE "staging"."user_interactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_read_cache" ON "staging"."vector_similarity_cache" FOR SELECT USING ((("user_id")::"uuid" = "auth"."current_uid"()));



ALTER TABLE "staging"."user_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_clouds" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_personalities" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."vector_generation_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."vector_similarity_cache" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."work_periods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."zorgo_ingredients" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "staging" TO "anon";
GRANT USAGE ON SCHEMA "staging" TO "authenticated";
GRANT USAGE ON SCHEMA "staging" TO "service_role";



GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "anon";
GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "anon";
GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "service_role";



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



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_1"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_1"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_1"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_2"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_2"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_2"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_3"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_3"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_3"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_4"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_4"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_4"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_5"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_5"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_5"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_6"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_6"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_6"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_7"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_7"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_7"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_8"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_8"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_8"() TO "service_role";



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



GRANT ALL ON TABLE "staging"."base_items" TO "anon";
GRANT ALL ON TABLE "staging"."base_items" TO "authenticated";
GRANT ALL ON TABLE "staging"."base_items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."bundled_items" TO "anon";
GRANT ALL ON TABLE "staging"."bundled_items" TO "authenticated";
GRANT ALL ON TABLE "staging"."bundled_items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."bundled_items_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."bundled_items_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."bundled_items_id_seq" TO "service_role";



GRANT ALL ON TABLE "staging"."bundles" TO "anon";
GRANT ALL ON TABLE "staging"."bundles" TO "authenticated";
GRANT ALL ON TABLE "staging"."bundles" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."bundles_bundle_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."bundles_bundle_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."bundles_bundle_id_seq" TO "service_role";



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



RESET ALL;
