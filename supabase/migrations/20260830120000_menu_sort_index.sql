-- Menu display ordering.
--
-- One nullable smallint per table. NULL means "no opinion", and the query's
-- tiebreak takes over — alphabetical for categories, items and rule options,
-- price-ascending for variants (alphabetical sizes reads "Large, Medium,
-- Small"), rule_id for rule groups. Nullable rather than `default 0` on
-- purpose: it lets a franchise pin the two things it cares about and leave the
-- other 188 alphabetical, instead of having to number everything or resort to
-- negatives.
--
-- Every read goes through getMenu() in packages/zorgo/universal/utils/menuUtils.ts,
-- so these six columns cover the prebuilt sites, the client MenuStore, POS and
-- kiosk at once.
--
-- base_items.sort_index is the one throwaway here: it dies with the table when
-- base_items folds into a recursive items tree, at which point items.sort_index
-- covers both levels on its own.

alter table categories       add column if not exists sort_index smallint;
alter table base_items       add column if not exists sort_index smallint;
alter table items            add column if not exists sort_index smallint;
alter table item_rules       add column if not exists sort_index smallint;
alter table rule_items       add column if not exists sort_index smallint;
alter table rule_components  add column if not exists sort_index smallint;

comment on column categories.sort_index is
	'Menu section order. NULL sorts last, then alphabetically by name.';
comment on column base_items.sort_index is
	'Item order within a category. NULL sorts last, then alphabetically by name.';
comment on column items.sort_index is
	'Variant order within an item. NULL sorts last, then by price ascending.';
comment on column item_rules.sort_index is
	'Rule-group order within one attachment level. NULL sorts last, then by rule_id.';
comment on column rule_items.sort_index is
	'Option order within a rule. Shares one sequence with rule_components. NULL sorts last, then alphabetically by name.';
comment on column rule_components.sort_index is
	'Option order within a rule. Shares one sequence with rule_items. NULL sorts last, then alphabetically by name.';

-- Zestia's Gyro Bar catering form (base_item 348). Its order was previously
-- hardcoded in the site as "component-only rules first" (sortCateringRules);
-- this is that intent as data, in build order, so dropping the heuristic does
-- not reshuffle the live form. Steps of 10 leave room to insert.
--
-- Rules 440/441/442 stay NULL: they are the empty duplicates of 444/445 that
-- the site filters out anyway (see 20260828130000_zestia_drop_empty_catering_rules).
update item_rules set sort_index = v.sort_index
from (values
	(446, 10),  -- Protein Choice
	(443, 20),  -- Choose your spreads
	(445, 30),  -- Trays
	(444, 40),  -- Pita Chips
	(439, 50),  -- Spinach Pie
	(477, 60),  -- Desserts
	(438, 70)   -- Beverages
) as v(rule_id, sort_index)
where item_rules.rule_id = v.rule_id
  and item_rules.base_item_id = 348;
