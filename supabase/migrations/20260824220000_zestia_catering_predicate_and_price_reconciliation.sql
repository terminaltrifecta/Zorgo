-- ZOR-396 / ZOR-403: canonical catering predicate data fix + menu.ts price reconciliation.

-- 1. items.name has the same embedded-newline HTML-import artifact that ZOR-395 cleaned
--    on base_items.name, but ZOR-395 only touched base_items. Same fix, other table.
update items i
set name = trim(regexp_replace(i.name, '\s+', ' ', 'g'))
from base_items bi
where bi.base_item_id = i.base_item_id
  and bi.franchise_id = 15
  and i.name ~ '\s{2,}|\n';

-- 2. ZOR-396's headline bug: category 232 ("Catering A La Carte") was never flagged
--    is_catering, so an order containing only à-la-carte catering items (Greek Salad,
--    Side of Meat, Dipping Platter) skips the catering flow entirely. 231 is already
--    correctly flagged; 232 just needs the same treatment.
update categories set is_catering = true where category_id = 232;

-- 3. French Fries (335) and Greek Fries (505) in Sides and Sharables were priced at
--    their catering per-person add-on rate ($1.99 / $2.99) instead of the regular
--    walk-up rate ($4.45 / $6.10) — confirmed against the live site. This is the same
--    dual-listing pattern already established for Pita Chips (338 regular vs 503
--    catering): the regular items get the regular price, and dedicated catering-side
--    items get the catering price as a new Gyro Bar rule-group option.
update items set price = 445 where item_id = 362; -- French Fries (regular)
update items set price = 610 where item_id = 555; -- Greek Fries (regular)

with ff_base as (
    insert into base_items (name, category_id, franchise_id, per_person)
    values ('French Fries', 231, 15, false)
    returning base_item_id
),
ff_item as (
    insert into items (base_item_id, name, price)
    select base_item_id, 'French Fries', 199 from ff_base
    returning item_id
),
gf_base as (
    insert into base_items (name, category_id, franchise_id, per_person)
    values ('Greek Fries', 231, 15, false)
    returning base_item_id
),
gf_item as (
    insert into items (base_item_id, name, price)
    select base_item_id, 'Greek Fries', 299 from gf_base
    returning item_id
),
fries_rule as (
    -- included_quantity 0: neither fries choice is free -- both are priced add-ons
    -- on the site (see ZOR-XXX: Gyro Bar add-ons were shipping with included_quantity=1
    -- and upcharge_price=0, which together zeroed out every add-on's charge).
    insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, is_portionable)
    values (348, 'Fries', 0, 1, 0, false)
    returning rule_id
)
insert into rule_items (rule_id, item_id, upcharge_price)
select fries_rule.rule_id, x.item_id, x.upcharge_price
from fries_rule, (
    select item_id, 199 as upcharge_price from ff_item
    union all
    select item_id, 299 as upcharge_price from gf_item
) x;

-- 4. Five franchise-15 base_items have never had a price (ZOR-395's "seven
--    variant-less items", minus 336 deleted and 504 folded into catering). The live
--    site already prices all five; seed the DB from it. (Greek Pita Chips with Spread
--    and the 2oz/4oz Spread items also imply a spread-size + spread-flavor
--    customization — Hummus/Garlic/YCG/Spicy Feta, matching the sauces already in the
--    Gyro Bar's "Choose your spreads" rule (443) — that's a follow-up rule-structure
--    task, not addressed here; this only seeds a first flat price.)
insert into items (base_item_id, name, price) values
    (341, 'Greek Pita Chips with Spread', 995),
    (342, 'Side Salad', 610),
    (343, 'Tomato Garlic Peas', 995),
    (344, '2oz Spread or Dressing', 130),
    (345, '4oz Spread or Dressing', 150);
