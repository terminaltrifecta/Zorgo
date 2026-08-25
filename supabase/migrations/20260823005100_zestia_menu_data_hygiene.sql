-- ZOR-395: Franchise-15 (Zestia) menu data hygiene.
-- Imported from HTML and never cleaned; the ported site reads this data directly.

-- 1. Item names carry literal newlines/indentation from the HTML import (26 of 33
--    regular items). Slugs survive it (menuItemNameToSlug collapses \s+), display does
--    not. Collapse any run of whitespace (including newlines) to a single space.
update base_items
set name = trim(regexp_replace(name, '\s+', ' ', 'g'))
where franchise_id = 15
  and name ~ '\s{2,}|\n';

-- 2. Greek Fries exists twice: 336 (no variants, no price) and 505 ($2.99, has a
--    variant). 336 is a dead duplicate — delete it outright.
delete from base_items where base_item_id = 336;

-- 3. Categories 251 and 252 are both named "Catering", both distinct from the real
--    "Catering Items" category (231, is_catering = true). 252 is empty. 251 holds only
--    the still-priceless "Greek Taco Bar" (504) — fold it into 231 and drop both dead
--    categories. Neither 251/252 nor base_item 504 are referenced anywhere in app code,
--    and 504 has zero variants today so it isn't orderable through any current channel
--    (POS included) — this is pure cleanup, not a production-order-flow change. Pricing
--    Greek Taco Bar is ZOR-403's job, not this migration's.
update base_items set category_id = 231 where base_item_id = 504;
delete from categories where category_id in (251, 252);

-- 4. franchises.site_url was NULL for franchise 15. jsonLd() in the port's prebuild
--    uses it for both `url` and `image` (${url}/images/logo.png).
update franchises set site_url = 'https://gozestia.com' where franchise_id = 15;

-- 5. Chicken Lemon Rice Soup (332) and Homemade Chocolate Chip Cookie (346) are in the
--    DB but not shown on the live (hardcoded) Zestia site. Hide them via the existing
--    visibility-exclusion mechanism (getMenuExclusions / visibility_condition_groups)
--    instead of deleting the rows, so they can be turned back on later without re-import.
with new_group as (
	insert into visibility_condition_groups (franchise_id, name, platform, condition, display_label, condition_version)
	values (
		15,
		'Hide unreleased items from Website',
		'website',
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
	)
	returning id
)
insert into visibility_condition_group_assignments (visibility_condition_group_id, base_item_id, effect)
select new_group.id, base_item_id, 'exclude'
from new_group, unnest(array[332, 346]) as base_item_id;

-- 6. Rice Pilaf Tray (542) and Greek Salad Tray (543) were $1.99 each, carried over from a
--    stale price sheet. The July 2026 Square catalog export pairs each "(EZ)" (EZCater
--    marketplace, commission-marked-up) package with an unmarked direct-order twin of the
--    same contents: Package 1 (Gyro Bar + both trays, non-EZ) is $14.95, and Package 0
--    (Gyro Bar, no sides, non-EZ) is $11.35 — matching our Gyro Bar base price exactly. That
--    puts both trays combined at $14.95 - $11.35 = $3.60. The catalog's standalone
--    single-tray SKUs price the two trays identically to each other, so split evenly:
--    $1.80 each.
update items set price = 180 where item_id in (542, 543);

-- 7. New "Desserts" selection group under Gyro Bar, alongside the existing "Choose your
--    spreads" (443) and "Protein Choice" (446) groups: Chocolate Chip Cookie at
--    $2.50/person, per the Zestia catering site.
with new_base_item as (
    insert into base_items (name, category_id, franchise_id)
    values ('Chocolate Chip Cookie', 231, 15)
    returning base_item_id
),
new_item as (
    insert into items (base_item_id, name, price)
    select base_item_id, 'Chocolate Chip Cookie', 250
    from new_base_item
    returning item_id
),
new_rule as (
    insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, is_portionable)
    values (348, 'Desserts', 0, null, 1, false)
    returning rule_id
)
insert into rule_items (rule_id, item_id, upcharge_price)
select new_rule.rule_id, new_item.item_id, 0
from new_rule, new_item;
