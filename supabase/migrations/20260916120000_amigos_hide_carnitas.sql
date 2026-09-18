-- Amigos Street Tacos (franchise_id 1): hide every item with "carnitas" in its name or
-- fixed component list — Carnitas Taco (29), Carnitas Taco (Hard Shell) (484), and
-- Meatlovers Taco (20, no "carnitas" in the name but has the Carnitas component baked in).
-- Hidden via the existing visibility-exclusion mechanism (getMenuExclusions /
-- visibility_condition_groups), same pattern as 20260823005100_zestia_menu_data_hygiene.sql,
-- across all three platforms so it also hides from kiosk and POS, not just the website.
with new_groups as (
	insert into visibility_condition_groups (franchise_id, name, platform, condition, display_label, condition_version)
	select
		1,
		'Hide carnitas items',
		platform,
		jsonb_build_object(
			'root', jsonb_build_object(
				'id', gen_random_uuid()::text,
				'name', null,
				'type', 'group',
				'operator', 'and',
				'children', jsonb_build_array(
					jsonb_build_object(
						'id', gen_random_uuid()::text,
						'type', 'constant',
						'value', true,
						'keyword', 'always'
					)
				)
			),
			'version', 1
		),
		'Always',
		1
	from unnest(array['website', 'kiosk', 'pos']) as platform
	returning id
)
insert into visibility_condition_group_assignments (visibility_condition_group_id, base_item_id, effect)
select new_groups.id, base_item_id, 'exclude'
from new_groups, unnest(array[29, 484, 20]) as base_item_id;

-- Carnitas as a selectable "Add Protein" add-on (8 categories) and in the two
-- "Select Tamale Filling" rules is a separate mechanism (rule_components) the exclusion
-- tables above can't reach. Remove those option rows outright so carnitas can't be
-- added to any other item either.
delete from rule_components
where option_id in (34, 36, 767, 772, 777, 782, 787, 792, 797, 802);
