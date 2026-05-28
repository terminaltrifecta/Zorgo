-- Wire up "Chicken" as a prep-ahead component at Jacob's location, attached
-- to both Jacob's Burrito and Jacob's Bowl, so we can exercise the new
-- pass-2 (servings_per_item) nudging end-to-end.
--
-- Reads to verify after running:
--   SELECT * FROM public.components WHERE name ILIKE 'chicken' ORDER BY id;
--   SELECT * FROM public.location_components lc
--     JOIN public.components c ON c.id = lc.component_id
--     WHERE c.name ILIKE 'chicken';
--   SELECT * FROM public.item_components ic
--     JOIN public.items i ON i.item_id = ic.item_id
--     JOIN public.components c ON c.id = ic.component_id
--     WHERE c.name ILIKE 'chicken' AND i.name ILIKE '%jacob%';

DO $$
DECLARE
	v_loc_id        INT;
	v_franchise_id  INT;
	v_component_id  INT;
	v_loccomp_id    INT;
	v_type_id       INT;
	v_ingredient_id INT;
	v_zorgo_ing_id  INT;
	v_item_record   RECORD;
	v_item_count    INT := 0;
BEGIN
	-- ----------------------------------------------------------------------
	-- 1. Locate Jacob's location and franchise.
	-- ----------------------------------------------------------------------
	SELECT location_id, franchise_id INTO v_loc_id, v_franchise_id
	FROM public.locations
	WHERE name ILIKE '%jacob%'
	ORDER BY location_id
	LIMIT 1;

	IF v_loc_id IS NULL THEN
		RAISE EXCEPTION 'No location matching ILIKE ''%%jacob%%'' found. Adjust the WHERE clause to match your dev data.';
	END IF;

	RAISE NOTICE 'Jacob location_id=%, franchise_id=%', v_loc_id, v_franchise_id;

	-- ----------------------------------------------------------------------
	-- 2. Find or create the component_type for proteins.
	--    Falls back to whatever exists in this franchise's component_types
	--    table if "Protein" isn't present.
	-- ----------------------------------------------------------------------
	SELECT id INTO v_type_id
	FROM public.component_types
	WHERE type_name ILIKE 'protein%'
	ORDER BY id
	LIMIT 1;

	IF v_type_id IS NULL THEN
		SELECT id INTO v_type_id
		FROM public.component_types
		ORDER BY id
		LIMIT 1;
	END IF;

	IF v_type_id IS NULL THEN
		INSERT INTO public.component_types (type_name)
		VALUES ('Protein')
		RETURNING id INTO v_type_id;
	END IF;

	-- ----------------------------------------------------------------------
	-- 3. Upsert the Chicken component (franchise-scoped, prep_ahead=true).
	-- ----------------------------------------------------------------------
	SELECT id INTO v_component_id
	FROM public.components
	WHERE franchise_id = v_franchise_id AND name ILIKE 'chicken'
	ORDER BY id
	LIMIT 1;

	IF v_component_id IS NULL THEN
		INSERT INTO public.components (franchise_id, name, component_type_id, prep_ahead)
		VALUES (v_franchise_id, 'Chicken', v_type_id, TRUE)
		RETURNING id INTO v_component_id;
		RAISE NOTICE 'Created components.id=% (Chicken)', v_component_id;
	ELSE
		UPDATE public.components
		SET prep_ahead = TRUE,
		    component_type_id = COALESCE(component_type_id, v_type_id)
		WHERE id = v_component_id;
		RAISE NOTICE 'Updated existing components.id=% to prep_ahead=true', v_component_id;
	END IF;

	-- ----------------------------------------------------------------------
	-- 4. Ensure there is at least one ingredient in the chicken recipe so
	--    K_X = sum(grams_per_serving) > 0. Pass-2 nudging skips the
	--    component otherwise (deduction loop has nothing to multiply).
	--    We use a "Chicken" ingredient if one exists; otherwise create one.
	-- ----------------------------------------------------------------------
	SELECT i.id INTO v_ingredient_id
	FROM public.ingredients i
	JOIN public.zorgo_ingredients zi ON zi.id = i.zorgo_ingredient_id
	WHERE i.franchise_id = v_franchise_id
	  AND zi.name ILIKE 'chicken%'
	ORDER BY i.id
	LIMIT 1;

	IF v_ingredient_id IS NULL THEN
		SELECT id INTO v_zorgo_ing_id
		FROM public.zorgo_ingredients
		WHERE name ILIKE 'chicken%'
		ORDER BY id
		LIMIT 1;

		IF v_zorgo_ing_id IS NULL THEN
			INSERT INTO public.zorgo_ingredients (name)
			VALUES ('Chicken')
			RETURNING id INTO v_zorgo_ing_id;
		END IF;

		INSERT INTO public.ingredients (franchise_id, zorgo_ingredient_id)
		VALUES (v_franchise_id, v_zorgo_ing_id)
		RETURNING id INTO v_ingredient_id;

		RAISE NOTICE 'Created ingredients.id=% (zorgo_ingredient_id=%)', v_ingredient_id, v_zorgo_ing_id;
	END IF;

	IF EXISTS (
		SELECT 1 FROM public.component_ingredients
		WHERE component_id = v_component_id AND ingredient_id = v_ingredient_id
	) THEN
		UPDATE public.component_ingredients
		SET grams_per_serving = GREATEST(grams_per_serving, 100)
		WHERE component_id = v_component_id AND ingredient_id = v_ingredient_id;
	ELSE
		INSERT INTO public.component_ingredients (component_id, ingredient_id, grams_per_serving)
		VALUES (v_component_id, v_ingredient_id, 100);
	END IF;

	-- ----------------------------------------------------------------------
	-- 5. Set up location_components for Jacob's location: 5kg starting
	--    stock, displayed in pounds (454 g/lb).
	-- ----------------------------------------------------------------------
	SELECT location_component_id INTO v_loccomp_id
	FROM public.location_components
	WHERE location_id = v_loc_id AND component_id = v_component_id
	LIMIT 1;

	IF v_loccomp_id IS NULL THEN
		INSERT INTO public.location_components (
			location_id, component_id, current_quantity_grams,
			grams_per_unit, preferred_display_unit
		)
		VALUES (v_loc_id, v_component_id, 5000, 454, 'lb')
		RETURNING location_component_id INTO v_loccomp_id;
		RAISE NOTICE 'Created location_components.id=% with 5000g stock', v_loccomp_id;
	ELSE
		UPDATE public.location_components
		SET current_quantity_grams = GREATEST(current_quantity_grams, 5000),
		    grams_per_unit = COALESCE(grams_per_unit, 454),
		    preferred_display_unit = COALESCE(preferred_display_unit, 'lb')
		WHERE location_component_id = v_loccomp_id;
		RAISE NOTICE 'Refreshed location_components.id=%', v_loccomp_id;
	END IF;

	-- ----------------------------------------------------------------------
	-- 6. Attach Chicken to every item variant of Jacob's Burrito and
	--    Jacob's Bowl. servings_per_item defaults to 1.0 — pass-2 nudging
	--    will refine this from real depletion.
	-- ----------------------------------------------------------------------
	FOR v_item_record IN
		SELECT i.item_id, i.name AS variant_name, bi.name AS base_name
		FROM public.items i
		JOIN public.base_items bi ON bi.base_item_id = i.base_item_id
		WHERE bi.franchise_id = v_franchise_id
		  AND (
		    bi.name ILIKE '%jacob%burrito%' OR
		    bi.name ILIKE '%jacob%bowl%' OR
		    i.name  ILIKE '%jacob%burrito%' OR
		    i.name  ILIKE '%jacob%bowl%'
		  )
	LOOP
		IF NOT EXISTS (
			SELECT 1 FROM public.item_components
			WHERE item_id = v_item_record.item_id AND component_id = v_component_id
		) THEN
			INSERT INTO public.item_components (item_id, component_id, servings_per_item)
			VALUES (v_item_record.item_id, v_component_id, 1.0);
			RAISE NOTICE 'Linked Chicken -> item_id=% (% / %)',
				v_item_record.item_id, v_item_record.base_name, v_item_record.variant_name;
		ELSE
			RAISE NOTICE 'Skipped item_id=% (already linked, preserved learned servings_per_item)',
				v_item_record.item_id;
		END IF;
		v_item_count := v_item_count + 1;
	END LOOP;

	IF v_item_count = 0 THEN
		RAISE WARNING 'No Jacob Burrito or Jacob Bowl items found. Check item names.';
	END IF;

	RAISE NOTICE 'Done. Linked Chicken component to % item variants.', v_item_count;
END $$;
