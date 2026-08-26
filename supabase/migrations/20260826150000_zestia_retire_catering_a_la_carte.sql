-- ZOR-396: retire category 232 ("Catering A La Carte").
--
-- 20260824220000 flagged both 231 and 232 as is_catering=true, but the canonical
-- catering category should be singular: the one real orders actually use. Franchise
-- 15's order history (234 orders, all-time) is anchored entirely by category 231
-- (Gyro Bar + its rule-item add-ons) — category 232 has never appeared in a single
-- order. It shipped but was never launched.
--
-- Confirmed zero references before deleting: order_items, order_item_selected_items,
-- rule_items, and item_rules all return 0 rows for these items/base_items, so this is
-- a clean hard delete (unlike 20260826140000's fries removal, which had to detach
-- rather than delete because real orders 7500-7502 held FK references).
delete from items where item_id in (382, 384, 387); -- Greek Salad, Side of Meat, Dipping Platter
delete from base_items where base_item_id in (352, 353, 354);
delete from categories where category_id = 232;
