/*****************************************************************
  ZESTIA  •  Initial data load for schema  containers_included
  Location: Warren  (location_id = 1)     Franchise: id = 3
*****************************************************************/
BEGIN;

/*----------------------------------------------------------------
  0.  Reference rows (insert-if-missing) – names match schema
----------------------------------------------------------------*/
/*================================================================
   0.  REFERENCE ROWS  —  ensure lookup rows exist by NAME
================================================================*/

-- ---------- franchises -----------------------------------------
-- Franchise ID 3 already exists in data.sql
-- INSERT INTO staging.franchises(franchise_id, name)
-- VALUES (3, 'Zestia Greek Street Food')
-- ON CONFLICT (franchise_id) DO NOTHING;

-- ---------- locations ------------------------------------------  
-- Location ID 1 already exists in data.sql
-- INSERT INTO staging.locations(location_id, name, franchise_id)
-- VALUES (1, 'Warren', 3)
-- ON CONFLICT (location_id) DO NOTHING;

-- ---------- container_types (type_name varchar UNIQUE) ---------
WITH vals(v) AS (
    VALUES ('Bucket'),('Tub'),('Metal Pan')
)
INSERT INTO staging.container_types(type_name)
SELECT v FROM vals
ON CONFLICT DO NOTHING;

-- ---------- component_types (type_name UNIQUE) -----------------
WITH vals(v) AS (
    VALUES ('Topping'),('Spread'),('Protein'),('Bread')
)
INSERT INTO staging.component_types(type_name)
SELECT v FROM vals
ON CONFLICT DO NOTHING;

-- ---------- item_statuses (status text UNIQUE) -----------------
WITH vals(v) AS (
    VALUES ('Active'),('Archived')
), base AS (
    SELECT COALESCE(MAX(status_id),0) AS max_id FROM staging.item_statuses
)
INSERT INTO staging.item_statuses(status_id,status)
SELECT base.max_id + ROW_NUMBER() OVER (), v
FROM   vals, base
ON CONFLICT DO NOTHING;

-- ---------- categories ------------------------------
WITH vals(v) AS (
    VALUES ('Sandwich'),('Bowl'),('Side')
)
INSERT INTO staging.categories(franchise_id, name)
SELECT 3, v FROM vals
ON CONFLICT DO NOTHING;

-- ---------- inventory_transaction_types ----------------
INSERT INTO staging.inventory_transaction_types(name)
VALUES ('Initial Stock'), ('Sale'), ('Stock Received'), ('Preparation'), ('Waste'), ('Adjustment')
ON CONFLICT DO NOTHING;

/*----------------------------------------------------------------
  PREP: align sequences for identity tables BEFORE data inserts
----------------------------------------------------------------*/
SELECT setval('staging.base_items_base_item_id_seq',
              COALESCE((SELECT MAX(base_item_id) FROM staging.base_items),0));
SELECT setval('staging.items_item_id_seq',
              COALESCE((SELECT MAX(item_id) FROM staging.items),0));

/*----------------------------------------------------------------
  1.  Containers   (table staging.containers)
      columns: id, location_id, name, notes, weight_grams, container_type_id
----------------------------------------------------------------*/
WITH ct AS (
      SELECT id, type_name
      FROM   staging.container_types
), ins(id,name,lb,oz,type_name) AS (
      VALUES
        (1,'White Bucket',      1,  2,'Bucket'),
        (2,'Bus Tub',           2,  5,'Tub'),
        (3,'Small Metal Pan',   1,  2,'Metal Pan'),
        (4,'Medium Metal Pan',  1, 10,'Metal Pan'),
        (5,'Flat Metal Pan',    1, 10,'Metal Pan')
)
INSERT INTO staging.containers
        (id, location_id, name, weight_grams, container_type_id)
SELECT  i.id,
        1,                                            -- Warren
        i.name,
        ROUND(i.lb*453.592 + i.oz*28.3495,2) AS weight_grams,
        ct.id
FROM   ins i
JOIN   ct  ON ct.type_name = i.type_name
ON CONFLICT (id) DO UPDATE
      SET name          = EXCLUDED.name,
          weight_grams  = EXCLUDED.weight_grams,
          container_type_id = EXCLUDED.container_type_id;

/*----------------------------------------------------------------
  2.  Helper – fetch / create ingredient.id by name
----------------------------------------------------------------*/
DROP FUNCTION IF EXISTS staging._get_ing(INT, TEXT);
CREATE OR REPLACE FUNCTION staging._get_ing(fr_id INT, ing_name TEXT)
RETURNS INT LANGUAGE plpgsql AS
$$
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

/*----------------------------------------------------------------
  3.  Components   (calls 7-parameter create_component)
----------------------------------------------------------------*/
DO
$$
DECLARE
    -- container primary keys
    cn_white_bucket  INT := 1;
    cn_bus_tub       INT := 2;
    cn_pan_small     INT := 3;
    cn_pan_medium    INT := 4;
    cn_pan_flat      INT := 5;

    -- component-type ids
    ct_topping  INT := (SELECT id FROM staging.component_types WHERE type_name='Topping');
    ct_spread   INT := (SELECT id FROM staging.component_types WHERE type_name='Spread');
    ct_protein  INT := (SELECT id FROM staging.component_types WHERE type_name='Protein');
    ct_bread    INT := (SELECT id FROM staging.component_types WHERE type_name='Bread');

    LOC_ID  CONSTANT INT := 1;   -- Warren

BEGIN
    /*---------------- Greeko de Gallo ----------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','Greeko de Gallo',
            'component_type_id',ct_topping,
            'serving_weight',113.398,
            'container_id',cn_pan_small
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Cucumbers, Fresh'),'grams_per_serving',56.70),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Tomatoes, Roma')   ,'grams_per_serving',56.70),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Kosher Salt')      ,'grams_per_serving', 5.00),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Minced Garlic')    ,'grams_per_serving', 5.00),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Parsley, Fresh')   ,'grams_per_serving', 5.00)
        ),
        LOC_ID, TRUE, 12, 0, 0);

    /*---------------- Marinated Cabbage ---------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','Marinated Cabbage',
            'component_type_id',ct_topping,
            'serving_weight',113.398,
            'container_id',cn_pan_small
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Cabbage, Red')     ,'grams_per_serving',99.5),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Juice, Lemon')     ,'grams_per_serving',3.1),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Oil, Olive Extra Virgin'),'grams_per_serving',2.0),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Minced Garlic')    ,'grams_per_serving',4.2),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Parsley, Fresh')   ,'grams_per_serving',4.2)
        ),
        LOC_ID, TRUE, 3 /*servings per container*/, 0, 0);

    /*---------------- YCG (Tzatziki) ------------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','YCG',
            'component_type_id',ct_spread,
            'serving_weight',56.699,
            'container_id',cn_pan_small
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Greek Yogurt')     ,'grams_per_serving',40),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Cucumbers, Fresh') ,'grams_per_serving',14),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Minced Garlic')    ,'grams_per_serving',2.7)
        ),
        LOC_ID, TRUE, 24, 0, 0);

    /*---------------- Marinated Chickpeas -------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','Marinated Chickpeas',
            'component_type_id',ct_topping,
            'serving_weight',113.398,
            'container_id',cn_pan_medium
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Beans, Garbanzo Can'),'grams_per_serving',113.398),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Kosher Salt')        ,'grams_per_serving',7.1),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Paprika')            ,'grams_per_serving',7.1),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Parsley, Fresh')     ,'grams_per_serving',7.1)
        ),
        LOC_ID, TRUE, 16, 0, 0);

    /*---------------- Sliced Lamb ---------------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','Sliced Lamb',
            'component_type_id',ct_protein,
            'serving_weight',113.398
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',
               staging._get_ing(3,'Gyro Cone, Large (Beef/Lamb)'),
               'grams_per_serving',113.398)
        ),
        LOC_ID, FALSE, NULL, 0, 0);

    /*---------------- White Pita ----------------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','White Pita',
            'component_type_id',ct_bread,
            'serving_weight',85
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Bread, Dough Ball'),'grams_per_serving',80),
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Oil, Soy')         ,'grams_per_serving',5)
        ),
        LOC_ID, FALSE, NULL, 0, 0);

    /*---------------- Diced Tomatoes ------------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','Diced Tomatoes',
            'component_type_id',ct_topping,
            'serving_weight',113.398,
            'container_id',cn_pan_flat
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Tomatoes, Roma'),
                               'grams_per_serving',113.398)
        ),
        LOC_ID, TRUE, 40, 0, 0);

    /*---------------- Sliced Onion --------------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','Sliced Onion',
            'component_type_id',ct_topping,
            'serving_weight',113.398,
            'container_id',cn_pan_small
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',staging._get_ing(3,'Onions, Red'),
                               'grams_per_serving',113.398)
        ),
        LOC_ID, TRUE, 8, 0, 0);

    /*---------------- French Fries --------------------*/
    PERFORM staging.create_component(
        jsonb_build_object(
            'franchise_id',3,'name','French Fries',
            'component_type_id',ct_topping,
            'serving_weight',10
        ),
        jsonb_build_array(
            jsonb_build_object('ingredient_id',staging._get_ing(3,'French Fries'),
                               'grams_per_serving',10)
        ),
        LOC_ID, FALSE, NULL, 0, 0);
END;
$$;

/*----------------------------------------------------------------
  4.  Menu  (base_items, variant, combos)
----------------------------------------------------------------*/
DO
$$
DECLARE
    cat_sandwich INT;
    cat_bowl     INT;
    cat_side     INT;

    st_active INT;

    -- Component IDs that need to be fetched
    comp_pita  INT;
    comp_ycg   INT;
    comp_dtom  INT;
    comp_fries INT;
    comp_onion INT;

    b_gyro   INT;
    b_bowl   INT;
    b_salad  INT;
    b_rice   INT;
    b_fries  INT;
    b_gfries INT;
    
    v_item_id INT;
BEGIN
    /* fetch category and status ids (use first match) */
    SELECT category_id INTO cat_sandwich FROM staging.categories
    WHERE name='Sandwich' ORDER BY category_id LIMIT 1;
    SELECT category_id INTO cat_bowl FROM staging.categories
    WHERE name='Bowl' ORDER BY category_id LIMIT 1;
    SELECT category_id INTO cat_side FROM staging.categories
    WHERE name='Side' ORDER BY category_id LIMIT 1;

    SELECT status_id INTO st_active FROM staging.item_statuses
    WHERE status='Active' ORDER BY status_id LIMIT 1;

    /* fetch component ids (use first match to avoid multi-row errors) */
    SELECT id INTO comp_pita FROM staging.components
    WHERE name='White Pita' AND franchise_id=3 ORDER BY id LIMIT 1;
    SELECT id INTO comp_ycg FROM staging.components
    WHERE name='YCG' AND franchise_id=3 ORDER BY id LIMIT 1;
    SELECT id INTO comp_dtom FROM staging.components
    WHERE name='Diced Tomatoes' AND franchise_id=3 ORDER BY id LIMIT 1;
    SELECT id INTO comp_fries FROM staging.components
    WHERE name='French Fries' AND franchise_id=3 ORDER BY id LIMIT 1;
    SELECT id INTO comp_onion FROM staging.components
    WHERE name='Sliced Onion' AND franchise_id=3 ORDER BY id LIMIT 1;

    /*------------- Gyro + Americano variant -------------*/
    -- Get existing Gyro base_item_id
    SELECT base_item_id INTO b_gyro FROM staging.base_items
    WHERE name='Gyro' AND franchise_id=3 ORDER BY base_item_id LIMIT 1;
    
    -- If Gyro doesn't exist, create it
    IF b_gyro IS NULL THEN
        b_gyro := (staging.create_items(
            jsonb_build_array(
                jsonb_build_object(
                    'name','Gyro',
                    'franchise_id',3,
                    'category_id',cat_sandwich,
                    'status_id',st_active,
                    'bundled_items',jsonb_build_array(),
                    'rules',jsonb_build_array(),
                    'variants',jsonb_build_array(
                        jsonb_build_object(
                            'name','Americano',
                            'price',1130,
                            'status_id',st_active,
                            'components',jsonb_build_array(
                                jsonb_build_object('component_id',comp_dtom ,'servings_per_item',1),
                                jsonb_build_object('component_id',comp_pita ,'servings_per_item',1),
                                jsonb_build_object('component_id',comp_ycg  ,'servings_per_item',1),
                                jsonb_build_object('component_id',comp_fries,'servings_per_item',1),
                                jsonb_build_object('component_id',comp_onion,'servings_per_item',1)
                            )
                        )
                    )
                )
            )
        ))[1];
    ELSE
        -- Just add the Americano variant to existing Gyro
        INSERT INTO staging.items(base_item_id, name, price, status_id)
        VALUES (b_gyro, 'Americano', 1130, st_active)
        ON CONFLICT DO NOTHING;
        
        -- Get the item_id for linking components
        SELECT item_id INTO v_item_id FROM staging.items
        WHERE base_item_id = b_gyro AND name = 'Americano'
        ORDER BY item_id DESC LIMIT 1;
        
        -- Add component links if we got an item_id
        IF v_item_id IS NOT NULL THEN
            INSERT INTO staging.item_components(item_id, component_id, servings_per_item)
            VALUES 
                (v_item_id, comp_dtom, 1),
                (v_item_id, comp_pita, 1),
                (v_item_id, comp_ycg, 1),
                (v_item_id, comp_fries, 1),
                (v_item_id, comp_onion, 1)
            ON CONFLICT DO NOTHING;
        END IF;
    END IF;

    /*------------- Other base items (no variants yet) ---*/
    -- Note: Bowl already exists in data.sql, skip it
    WITH new_rows(name,franchise_id,category_id,status_id) AS (
        VALUES
            -- ('Bowl',            3,cat_bowl,st_active), -- Already exists
            ('Salad',           3,cat_bowl,st_active),
            ('Side Rice',       3,cat_side,st_active),
            ('Side French Fry', 3,cat_side,st_active),
            ('Side Greek Fry',  3,cat_side,st_active)
    )
    INSERT INTO staging.base_items(name,franchise_id,category_id,status_id)
    SELECT n.*
    FROM   new_rows n
    WHERE  NOT EXISTS (
        SELECT 1 FROM staging.base_items b
        WHERE  b.name = n.name AND b.franchise_id = n.franchise_id
    );

    /* Fetch the base_item_ids for the items we just inserted */
    -- Bowl already exists in data.sql
    SELECT base_item_id INTO b_bowl FROM staging.base_items
    WHERE name='Bowl' AND franchise_id=3 ORDER BY base_item_id LIMIT 1;
    SELECT base_item_id INTO b_salad FROM staging.base_items
    WHERE name='Salad' AND franchise_id=3 ORDER BY base_item_id LIMIT 1;
    SELECT base_item_id INTO b_rice FROM staging.base_items
    WHERE name='Side Rice' AND franchise_id=3 ORDER BY base_item_id LIMIT 1;
    SELECT base_item_id INTO b_fries FROM staging.base_items
    WHERE name='Side French Fry' AND franchise_id=3 ORDER BY base_item_id LIMIT 1;
    SELECT base_item_id INTO b_gfries FROM staging.base_items
    WHERE name='Side Greek Fry' AND franchise_id=3 ORDER BY base_item_id LIMIT 1;

    /*------------- Combos (bundled_items) ---------------*/
    -- Only insert bundles if we have valid IDs
    IF b_gfries IS NOT NULL AND b_gyro IS NOT NULL THEN
        INSERT INTO staging.bundled_items(bundled_item_id,included_item_id,quantity)
        VALUES (b_gfries,b_gyro,1)
        ON CONFLICT DO NOTHING;
    END IF;
    
    IF b_fries IS NOT NULL AND b_gyro IS NOT NULL THEN
        INSERT INTO staging.bundled_items(bundled_item_id,included_item_id,quantity)
        VALUES (b_fries,b_gyro,1)
        ON CONFLICT DO NOTHING;
    END IF;
END;
$$;

/*----------------------------------------------------------------
  Done — run your CSV importer next to seed stock & prices
----------------------------------------------------------------*/
COMMIT;