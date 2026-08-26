-- Reverts the catering fries added by 20260824220000. Zestia cannot produce fries for
-- catering at all, so neither French Fries nor Greek Fries should be orderable there.
-- The regular Sides & Sharables listings (items 362 / 555, base_items 335 / 505) are a
-- different product and stay exactly as they are, at the walk-up prices that migration
-- also corrected.
--
-- The only row deleted is the rule_items pairing. Neither `items` nor `item_rules` can
-- go: order_item_selected_items holds NO ACTION foreign keys to both, and test orders
-- 7500-7502 reference item 756, item 757 and rule 480. `base_items` cannot go either —
-- items.base_item_id is NOT NULL, so its FK's ON DELETE SET NULL can never fire. The
-- menu links are severed instead, which is what actually decides what a customer can
-- order, and every step is reversible.

-- 1. Drop both options from the Gyro Bar's "Fries" add-on group.
delete from rule_items where rule_id = 480;

-- 2. Detach the now-empty rule from the Gyro Bar. getRules() matches rules by
--    item_id / base_item_id / category_id, so a rule attached to none of them is
--    invisible to the menu while order 7502's rule_id 480 reference stays valid.
--    (Deleting the rule outright is what the FK above forbids.)
update item_rules set base_item_id = null where rule_id = 480;

-- 3. Unlist the standalone catering entries. Deleting the base items is not possible:
--    items.base_item_id is NOT NULL, so the FK's ON DELETE SET NULL can never fire and
--    the delete aborts. base_items.category_id *is* nullable, and getMenu always hands
--    getBaseItems the franchise's categories, which filters `.in("category_id", ...)` —
--    a null category matches no `in` list, so the base item leaves every menu while
--    items 756/757 stay intact for the orders that reference them.
update base_items set category_id = null where base_item_id in (650, 651);
