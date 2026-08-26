-- ZOR-XXX: Gyro Bar add-on rule options (Beverages, Spinach Pie, Pita Chips, Trays,
-- Desserts) were never given a per-selection upcharge_price -- the picker showed
-- each item's real menu price, but the server only ever charged rule_items.upcharge_price,
-- which sat at 0 (or null, for Spinach Pies). Every catering order that picked one of
-- these add-ons was undercharged for it. Order LK7 (Ann Carpenter) is the case that
-- surfaced this: charged $11.35/person base only, should have been ~$17.94/person with
-- her selected Rice Pilaf Tray + Greek Salad Tray + Spinach Pies.
--
-- Backfill from items.price, the value the picker has always shown as truth.
update rule_items ri
set upcharge_price = i.price
from items i
where ri.item_id = i.item_id
  and ri.rule_id in (438, 439, 444, 445, 477); -- Beverages, Spinach Pie, Pita Chips, Trays, Desserts

-- None of these groups offer a free option -- every choice is priced on the site with
-- no "1 included" messaging. included_quantity=1 was silently waiving whichever option
-- got picked first in each group, on top of the missing prices above.
update item_rules
set included_quantity = 0
where rule_id in (438, 439, 444, 445, 477);
