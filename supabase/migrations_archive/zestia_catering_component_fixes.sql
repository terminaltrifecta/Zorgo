-- Fix Zestia catering component breakdown for accurate brief generation.
--
-- Changes:
--   1. per_person = false on Rice Pilaf Tray, Greek Salad Tray, Pita Chips
--   2. Behavior 1 (salad/dressing tray count): corrected step params
--   3. Behavior 2 (Crumbled Feta):             corrected step params
--   4. Behavior 3 (Tomatoes/Cucumber):          corrected step params
--   5. Crumbled Feta linked to Greek Salad Tray via item_components
--   6. New component "Tomatoes for Salad" + item_components row
--   7. New component "Cucumber for Salad" + item_components row
--   8. Greek Dressing display_unit set to 'trays'
--
-- Verify after running:
--   SELECT base_item_id, name, per_person FROM public.base_items WHERE base_item_id IN (499,500,503);
--   SELECT * FROM public.component_quantity_behaviors WHERE id IN (1,2,3);
--   SELECT ic.*, c.name FROM public.item_components ic JOIN public.components c ON c.id = ic.component_id WHERE ic.item_id = 543;
--   SELECT id, name, serving_weight, measurement_type, display_unit FROM public.components WHERE name ILIKE ANY(ARRAY['%tomato%salad%','%cucumber%salad%','%dressing%']);

DO $$
DECLARE
  v_tomatoes_comp_id  INT;
  v_cucumber_comp_id  INT;
  v_franchise_id      INT;
BEGIN
  -- -------------------------------------------------------------------------
  -- Resolve Zestia franchise id.
  -- -------------------------------------------------------------------------
  SELECT franchise_id INTO v_franchise_id
  FROM public.franchises
  WHERE name ILIKE '%zestia%'
  LIMIT 1;

  IF v_franchise_id IS NULL THEN
    RAISE EXCEPTION 'Zestia franchise not found.';
  END IF;

  RAISE NOTICE 'Zestia franchise_id=%', v_franchise_id;

  -- -------------------------------------------------------------------------
  -- 1. per_person = false on the three non-primary catering base items.
  --    null means "not a catering item"; false means "catering, tray/unit style".
  -- -------------------------------------------------------------------------
  UPDATE public.base_items
  SET per_person = false
  WHERE base_item_id IN (
    499, -- Rice Pilaf Tray
    500, -- Greek Salad Tray
    503  -- Pita Chips
  );
  RAISE NOTICE 'Set per_person=false on Rice Pilaf Tray (499), Greek Salad Tray (500), Pita Chips (503).';

  -- -------------------------------------------------------------------------
  -- 2. Behavior 1 — salad/dressing tray count.
  --    Old: threshold=10, interval=12.5  →  gave 0 for headcount<10 and
  --    wrong breakpoints everywhere else.
  --    New: gives 0.5 trays at n=1–15, 1.0 at n=16–30, 1.5 at n=31–45, …
  -- -------------------------------------------------------------------------
  UPDATE public.component_quantity_behaviors
  SET
    headcount_threshold = 1,
    starting_amount     = 0.5,
    step_size           = 0.5,
    step_interval       = 15
  WHERE id = 1;
  RAISE NOTICE 'Updated behavior 1 (salad/dressing tray count).';

  -- -------------------------------------------------------------------------
  -- 3. Behavior 2 — Crumbled Feta oz.
  --    Old: threshold=10, interval=5  →  0 under 10 people, stepped too fast.
  --    New: 8 oz at n=1–15, 16 oz at n=16–30, 24 oz at n=31–45, …
  -- -------------------------------------------------------------------------
  UPDATE public.component_quantity_behaviors
  SET
    headcount_threshold = 1,
    starting_amount     = 8,
    step_size           = 8,
    step_interval       = 15
  WHERE id = 2;
  RAISE NOTICE 'Updated behavior 2 (Crumbled Feta oz).';

  -- -------------------------------------------------------------------------
  -- 4. Behavior 3 — Tomatoes for Salad + Cucumber for Salad oz.
  --    Old: threshold=10, starting=11, step=11, interval=10 (never assigned).
  --    New: 10 oz at n=1–15, 20 oz at n=16–30, 30 oz at n=31–45, …
  -- -------------------------------------------------------------------------
  UPDATE public.component_quantity_behaviors
  SET
    headcount_threshold = 1,
    starting_amount     = 10,
    step_size           = 10,
    step_interval       = 15
  WHERE id = 3;
  RAISE NOTICE 'Updated behavior 3 (Tomatoes/Cucumber for Salad oz).';

  -- -------------------------------------------------------------------------
  -- 5. Link Crumbled Feta (component 345) to Greek Salad Tray (item 543).
  --    The component already existed with serving_weight=1 oz, measurement_type='weight'.
  --    It simply had no item_components row, so it never appeared on the brief.
  -- -------------------------------------------------------------------------
  IF NOT EXISTS (
    SELECT 1 FROM public.item_components
    WHERE item_id = 543 AND component_id = 345
  ) THEN
    INSERT INTO public.item_components (item_id, component_id, servings_per_item, behavior_id)
    VALUES (543, 345, 1, 2);
    RAISE NOTICE 'Linked Crumbled Feta (345) to Greek Salad Tray item (543) with behavior 2.';
  ELSE
    UPDATE public.item_components
    SET behavior_id = 2
    WHERE item_id = 543 AND component_id = 345;
    RAISE NOTICE 'Updated existing Crumbled Feta link on item 543.';
  END IF;

  -- -------------------------------------------------------------------------
  -- 6. Create "Tomatoes for Salad" component + link to Greek Salad Tray.
  --    Separate from the Gyro Bar Tomato (id=333, 1.5 oz/person, linear).
  --    serving_weight=1 so the behavior total (oz) passes through directly.
  -- -------------------------------------------------------------------------
  SELECT id INTO v_tomatoes_comp_id
  FROM public.components
  WHERE franchise_id = v_franchise_id
    AND name = 'Tomatoes for Salad'
  LIMIT 1;

  IF v_tomatoes_comp_id IS NULL THEN
    INSERT INTO public.components (franchise_id, name, serving_weight, measurement_type, component_type_id)
    VALUES (v_franchise_id, 'Tomatoes for Salad', 1, 'weight', 2)
    RETURNING id INTO v_tomatoes_comp_id;
    RAISE NOTICE 'Created Tomatoes for Salad component id=%', v_tomatoes_comp_id;
  ELSE
    UPDATE public.components
    SET serving_weight = 1, measurement_type = 'weight'
    WHERE id = v_tomatoes_comp_id;
    RAISE NOTICE 'Tomatoes for Salad already exists (id=%). Updated serving_weight/type.', v_tomatoes_comp_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.item_components
    WHERE item_id = 543 AND component_id = v_tomatoes_comp_id
  ) THEN
    INSERT INTO public.item_components (item_id, component_id, servings_per_item, behavior_id)
    VALUES (543, v_tomatoes_comp_id, 1, 3);
    RAISE NOTICE 'Linked Tomatoes for Salad to Greek Salad Tray item (543) with behavior 3.';
  END IF;

  -- -------------------------------------------------------------------------
  -- 7. Create "Cucumber for Salad" component + link to Greek Salad Tray.
  --    Same step params as Tomatoes for Salad (behavior 3): 10 oz per step.
  -- -------------------------------------------------------------------------
  SELECT id INTO v_cucumber_comp_id
  FROM public.components
  WHERE franchise_id = v_franchise_id
    AND name = 'Cucumber for Salad'
  LIMIT 1;

  IF v_cucumber_comp_id IS NULL THEN
    INSERT INTO public.components (franchise_id, name, serving_weight, measurement_type, component_type_id)
    VALUES (v_franchise_id, 'Cucumber for Salad', 1, 'weight', 2)
    RETURNING id INTO v_cucumber_comp_id;
    RAISE NOTICE 'Created Cucumber for Salad component id=%', v_cucumber_comp_id;
  ELSE
    UPDATE public.components
    SET serving_weight = 1, measurement_type = 'weight'
    WHERE id = v_cucumber_comp_id;
    RAISE NOTICE 'Cucumber for Salad already exists (id=%). Updated serving_weight/type.', v_cucumber_comp_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.item_components
    WHERE item_id = 543 AND component_id = v_cucumber_comp_id
  ) THEN
    INSERT INTO public.item_components (item_id, component_id, servings_per_item, behavior_id)
    VALUES (543, v_cucumber_comp_id, 1, 3);
    RAISE NOTICE 'Linked Cucumber for Salad to Greek Salad Tray item (543) with behavior 3.';
  END IF;

  -- -------------------------------------------------------------------------
  -- 8. Greek Dressing (component 336): set display_unit so it renders as
  --    "X trays" instead of "X units" on the catering brief.
  -- -------------------------------------------------------------------------
  UPDATE public.components
  SET display_unit = 'trays'
  WHERE id = 336;
  RAISE NOTICE 'Set display_unit=trays on Greek Dressing (336).';

  RAISE NOTICE 'Done. All Zestia catering fixes applied.';
END $$;
