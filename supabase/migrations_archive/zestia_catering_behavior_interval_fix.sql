-- Give each catering item_component its own dedicated behavior row and
-- update step_interval from 15 → 12, which matches the owner's matrix
-- exactly at n=80 and n=120.
--
-- White Pita (component 331, item 386, behavior 3, interval=15) is
-- intentionally left unchanged — its interval was owner-confirmed at n=80.
--
-- Component reference:
--   350 = Greek Salad Tray   item 543
--   336 = Greek Dressing     item 543
--   345 = Crumbled Feta      item 543, item 555
--   352 = Tomatoes for Salad item 543
--   353 = Cucumber for Salad item 543

DO $$
DECLARE
  v_beh_salad_tray INT;
  v_beh_dressing   INT;
  v_beh_feta_543   INT;
  v_beh_feta_555   INT;
  v_beh_tomatoes   INT;
  v_beh_cucumber   INT;
BEGIN
  INSERT INTO public.component_quantity_behaviors (headcount_threshold, starting_amount, step_size, step_interval)
  VALUES (1, 0.5, 0.5, 12) RETURNING id INTO v_beh_salad_tray;

  INSERT INTO public.component_quantity_behaviors (headcount_threshold, starting_amount, step_size, step_interval)
  VALUES (1, 0.5, 0.5, 12) RETURNING id INTO v_beh_dressing;

  INSERT INTO public.component_quantity_behaviors (headcount_threshold, starting_amount, step_size, step_interval)
  VALUES (1, 8, 8, 12) RETURNING id INTO v_beh_feta_543;

  INSERT INTO public.component_quantity_behaviors (headcount_threshold, starting_amount, step_size, step_interval)
  VALUES (1, 8, 8, 12) RETURNING id INTO v_beh_feta_555;

  INSERT INTO public.component_quantity_behaviors (headcount_threshold, starting_amount, step_size, step_interval)
  VALUES (1, 10, 10, 12) RETURNING id INTO v_beh_tomatoes;

  INSERT INTO public.component_quantity_behaviors (headcount_threshold, starting_amount, step_size, step_interval)
  VALUES (1, 10, 10, 12) RETURNING id INTO v_beh_cucumber;

  UPDATE public.item_components SET behavior_id = NULL            WHERE item_id = 386 AND component_id = 331;
  UPDATE public.item_components SET behavior_id = v_beh_salad_tray WHERE item_id = 543 AND component_id = 350;
  UPDATE public.item_components SET behavior_id = v_beh_dressing   WHERE item_id = 543 AND component_id = 336;
  UPDATE public.item_components SET behavior_id = v_beh_feta_543   WHERE item_id = 543 AND component_id = 345;
  UPDATE public.item_components SET behavior_id = v_beh_feta_555   WHERE item_id = 555 AND component_id = 345;
  UPDATE public.item_components SET behavior_id = v_beh_tomatoes   WHERE item_id = 543 AND component_id = 352;
  UPDATE public.item_components SET behavior_id = v_beh_cucumber   WHERE item_id = 543 AND component_id = 353;

  RAISE NOTICE 'Done. salad_tray=%, dressing=%, feta_543=%, feta_555=%, tomatoes=%, cucumber=%',
    v_beh_salad_tray, v_beh_dressing, v_beh_feta_543, v_beh_feta_555, v_beh_tomatoes, v_beh_cucumber;
END $$;
