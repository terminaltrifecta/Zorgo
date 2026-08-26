-- Catering briefs printed no prep quantities for item-type add-ons (trays, pies,
-- chips, fries, drinks, desserts). The read path was half of it -- ORDER_SELECT never
-- joined item_components behind a selected item -- and this is the other half: the
-- data those joins land on.
--
-- Absorbs 20260825190000_zestia_falafel_and_cookie_display_units.sql, which was never
-- applied (component 338 still had serving_weight null, and no Cookies component
-- existed). Every insert here is guarded, so applying it twice is a no-op.

-- 1. component_quantity_behaviors has RLS enabled and not one policy, so every reader
--    except service_role sees zero rows. Behaviour scaling ("half a tray, plus half per
--    twelve guests") therefore evaporated silently on the POS, kiosk and site, which
--    read orders with the anon/authenticated key -- a Greek Salad Tray for 100 guests
--    resolved to 100 trays instead of 4.5. This is menu reference data with no tenant
--    dimension, matching the read policies components and item_components already carry.
drop policy if exists "Enable read access for all users" on component_quantity_behaviors;
create policy "Enable read access for all users"
    on component_quantity_behaviors for select
    using (true);

-- 2. Display metadata. getComponentDisplayQuantity only formats a weight when
--    measurement_type = 'weight' AND serving_weight > 0; anything else prints
--    "<n> <display_unit or 'units'>". These four were falling through to bare "units".
--    'units' is not one of the two values the code understands ("weight" | "count"),
--    so component 350 was mistyped rather than merely unset.
update components set serving_weight = 2, display_unit = 'balls'
where id = 338; -- Falafel: sold by the ball, 1 serving = 2 balls

update components set measurement_type = 'count', display_unit = 'pies'
where id = 339; -- Spinach Pie

update components set measurement_type = 'count'
where id = 350; -- Greek Salad Tray: display_unit 'trays' was already right

update components set measurement_type = 'count', display_unit = 'bottles'
where id = 336; -- Greek Dressing

-- 3. Recipes for the four Gyro Bar rule options that had none, so they stayed blank on
--    the brief no matter what the read path did. One component per guest each.
--    Fries reuse the existing French Fries component (335, 8 oz per serving) for the
--    potato base -- if Greek Fries carries toppings the kitchen portions separately
--    (feta, herbs), those want their own item_components rows from the franchise.
insert into components (name, franchise_id, component_type_id, measurement_type, display_unit)
select 'Water Bottle', 15, 1, 'count', 'bottles'
where not exists (select 1 from components where franchise_id = 15 and name = 'Water Bottle');

insert into components (name, franchise_id, component_type_id, measurement_type, display_unit)
select 'Cookies', 15, 1, 'count', 'cookies'
where not exists (select 1 from components where franchise_id = 15 and name = 'Cookies');

insert into item_components (item_id, component_id, servings_per_item)
select v.item_id, v.component_id, 1
from (values
    (545, (select id from components where franchise_id = 15 and name = 'Water Bottle')), -- Water Bottle
    (741, (select id from components where franchise_id = 15 and name = 'Cookies')),      -- Chocolate Chip Cookie
    (756, 335),                                                                           -- French Fries
    (757, 335)                                                                            -- Greek Fries
) as v(item_id, component_id)
where v.component_id is not null
  and not exists (
    select 1 from item_components ic
    where ic.item_id = v.item_id and ic.component_id = v.component_id
);
