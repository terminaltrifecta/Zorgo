-- ZOR-409 — drop three Gyro Bar rules that have no options.
--
-- 440 (Greek Salad Tray) and 441 (Rice Pilaf Tray) have zero rule_items and zero
-- rule_components. Both trays are genuinely sellable through rule 445 "Trays",
-- which carries them, so these two are leftover empty groups and not the only
-- path to those items.
--
-- 442 (Pita Chips) is a duplicate of 444 (Pita Chips), which carries the three
-- real variants — Regular, Greek and Cinnamon.
--
-- All three are invisible today only because the site's sortCateringRules filters
-- zero-option rules out. Deleting them means the new catering page doesn't have to
-- keep that filter honest to avoid rendering three empty groups.
delete from public.item_rules
where rule_id in (440, 441, 442)
  and not exists (select 1 from public.rule_items ri where ri.rule_id = item_rules.rule_id)
  and not exists (select 1 from public.rule_components rc where rc.rule_id = item_rules.rule_id);
