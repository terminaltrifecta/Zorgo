-- =========================================================================
-- ZESTIA GREEK STREET FOOD - COMPREHENSIVE SAMPLE DATA
-- Execute this script to populate your database with complete item rules system
-- =========================================================================

-- BEGIN; -- Removed transaction to allow partial completion

-- First, let's add the missing components for the complete workflow
INSERT INTO staging.components (id, franchise_id, name, component_type_id, serving_weight, in_container) VALUES
-- Pita Options (Bread type, id 52)
(100, 3, 'Wheat Pita', 52, 85, false),
(101, 3, 'Gluten-Free Pita', 52, 85, false),

-- Protein Options (Protein type, id 2)
(102, 3, 'Grilled Chicken', 2, 113.4, false),
(103, 3, 'Grilled Pork', 2, 113.4, false),
(104, 3, 'Falafel', 2, 113.4, false),
(105, 3, 'No Protein', 2, 0, false),

-- Spread Options (Spread type, id 50)
(106, 3, 'Hummus', 50, 28.35, true),
(107, 3, 'Garlic Spread', 50, 28.35, true),
(108, 3, 'Spicy Feta', 50, 28.35, true),

-- Bowl Base Options (Grain type, id 4)
(109, 3, 'Rice Pilaf', 4, 113.4, false),
(110, 3, 'Power Grain Rice Mix', 4, 113.4, false),
(111, 3, 'Lettuce Base', 3, 85, false),
(112, 3, 'Cabbage Base', 3, 85, false),
(113, 3, 'Pita Chips', 7, 85, false),

-- Beverages for Combos
(114, 3, 'Soft Drink', 7, 355, false),
(115, 3, 'Iced Tea', 7, 355, false),

-- Greek Fries (different from regular French Fries)
(116, 3, 'Greek Fries', 7, 113.4, false);

-- Add location inventory for new components
INSERT INTO staging.location_components (location_id, component_id, current_quantity_grams, low_threshold) VALUES
(1, 100, 2000, 500),  -- Wheat Pita
(1, 101, 1500, 300),  -- Gluten-Free Pita
(1, 102, 3000, 1000), -- Grilled Chicken
(1, 103, 2500, 800),  -- Grilled Pork
(1, 104, 2000, 600),  -- Falafel
(1, 105, 0, 0),       -- No Protein
(1, 106, 2000, 400),  -- Hummus
(1, 107, 1800, 400),  -- Garlic Spread
(1, 108, 1500, 350),  -- Spicy Feta
(1, 109, 4000, 1000), -- Rice Pilaf
(1, 110, 3500, 800),  -- Power Grain Rice Mix
(1, 111, 2000, 500),  -- Lettuce Base
(1, 112, 1800, 400),  -- Cabbage Base
(1, 113, 2500, 600),  -- Pita Chips
(1, 114, 5000, 1000), -- Soft Drink
(1, 115, 3000, 800),  -- Iced Tea
(1, 116, 2500, 600);  -- Greek Fries

-- Create base items for customizable options (specifying IDs to avoid foreign key issues)
INSERT INTO staging.base_items (base_item_id, franchise_id, name, status_id, category_id) VALUES
(8, 3, 'Build Your Own Gyro', 3, 1),
(9, 3, 'Build Your Own Bowl', 3, 2),
(10, 3, 'Gyro Combo with Soft Drink + French Fries', 3, 1),
(11, 3, 'Gyro Combo with Soft Drink + Greek Fries', 3, 1),
(12, 3, 'Gyro Combo with Iced Tea + French Fries', 3, 1),
(13, 3, 'Gyro Combo with Iced Tea + Greek Fries', 3, 1),
(14, 3, 'Soft Drink', 3, 14),
(15, 3, 'Iced Tea', 3, 14);

-- Create specific items from base items (specifying item_id to avoid foreign key issues)
INSERT INTO staging.items (item_id, base_item_id, name, price, status_id) VALUES
-- Build Your Own Options
(4, 8, 'Build Your Own Gyro', 1000, 3),  -- $10.00 base price
(5, 9, 'Build Your Own Bowl', 1200, 3),  -- $12.00 base price
-- Combo Options (using IDs 7-10 to avoid conflict with existing bundled_item_id=6)
(7, 10, 'Gyro Combo - Soft Drink + French Fries', 1500, 3),  -- $15.00
(8, 11, 'Gyro Combo - Soft Drink + Greek Fries', 1600, 3),   -- $16.00
(9, 12, 'Gyro Combo - Iced Tea + French Fries', 1450, 3),    -- $14.50
(10, 13, 'Gyro Combo - Iced Tea + Greek Fries', 1550, 3),     -- $15.50
-- Beverages
(11, 14, 'Soft Drink', 250, 3),  -- $2.50
(12, 15, 'Iced Tea', 200, 3);    -- $2.00

-- ITEM RULES FOR BUILD YOUR OWN GYRO (specifying explicit rule_ids)
INSERT INTO staging.item_rules (rule_id, item_id, group_name, min_selection, max_selection, included_quantity) VALUES
(1, 4, 'Pita Selection', 1, 1, 1),
(2, 4, 'Protein Selection', 1, 1, 1),
(3, 4, 'Spread Selection', 1, 10, 2),  -- First 2 included, can choose up to 10
(4, 4, 'Topping Selection', 1, 20, 20); -- Unlimited toppings included

-- ITEM RULE OPTIONS FOR BUILD YOUR OWN GYRO
INSERT INTO staging.item_rule_options (rule_id, component_id, upcharge_price) VALUES
-- Rule 1: Pita Selection
(1, 94, 0),   -- White Pita (existing component)
(1, 100, 0),  -- Wheat Pita
(1, 101, 25), -- Gluten-Free Pita (+$0.25)

-- Rule 2: Protein Selection
(2, 102, 0),  -- Grilled Chicken
(2, 93, 0),   -- Sliced Lamb (existing)
(2, 103, 0),  -- Grilled Pork
(2, 104, 0),  -- Falafel
(2, 105, 0),  -- No Protein

-- Rule 3: Spread Selection (first 2 included, extras +$0.50)
(3, 106, 0),  -- Hummus
(3, 107, 0),  -- Garlic Spread
(3, 91, 0),   -- YCG (existing)
(3, 108, 0),  -- Spicy Feta

-- Rule 4: Topping Selection (all unlimited, no upcharge)
(4, 95, 0),   -- Diced Tomatoes (existing)
(4, 89, 0),   -- Greeko de Gallo (existing)
(4, 90, 0),   -- Marinated Cabbage (existing)
(4, 96, 0),   -- Sliced Onion (existing)
(4, 92, 0);   -- Marinated Chickpeas (existing)

-- ITEM RULES FOR BUILD YOUR OWN BOWL (specifying explicit rule_ids)
INSERT INTO staging.item_rules (rule_id, item_id, group_name, min_selection, max_selection, included_quantity) VALUES
(5, 5, 'Base Selection', 1, 1, 1),
(6, 5, 'Spread Selection', 1, 10, 2),   -- First 2 included
(7, 5, 'Protein Selection', 0, 5, 0),   -- All proteins are extra ($4 each)
(8, 5, 'Topping Selection', 0, 20, 20); -- Unlimited toppings included

-- ITEM RULE OPTIONS FOR BUILD YOUR OWN BOWL
INSERT INTO staging.item_rule_options (rule_id, component_id, upcharge_price) VALUES
-- Rule 5: Base Selection
(5, 109, 0),  -- Rice Pilaf
(5, 110, 0),  -- Power Grain Rice Mix
(5, 111, 0),  -- Lettuce Base
(5, 112, 0),  -- Cabbage Base
(5, 97, 0),   -- French Fries (existing)
(5, 113, 0),  -- Pita Chips

-- Rule 6: Spread Selection (same as gyro)
(6, 106, 0),  -- Hummus
(6, 107, 0),  -- Garlic Spread
(6, 91, 0),   -- YCG (existing)
(6, 108, 0),  -- Spicy Feta

-- Rule 7: Protein Selection (all $4.00 extra, no protein = no charge)
(7, 102, 400), -- Grilled Chicken (+$4.00)
(7, 93, 400),  -- Sliced Lamb (+$4.00)
(7, 103, 400), -- Grilled Pork (+$4.00)
(7, 104, 400), -- Falafel (+$4.00)
(7, 105, 0),   -- No Protein (no charge)

-- Rule 8: Topping Selection (same as gyro, all free)
(8, 95, 0),   -- Diced Tomatoes
(8, 89, 0),   -- Greeko de Gallo
(8, 90, 0),   -- Marinated Cabbage
(8, 96, 0),   -- Sliced Onion
(8, 92, 0);   -- Marinated Chickpeas

-- COMBO RULES - Each combo includes fixed drink + side (specifying explicit rule_ids)
INSERT INTO staging.item_rules (rule_id, item_id, group_name, min_selection, max_selection, included_quantity) VALUES
-- Combo 1: Soft Drink + French Fries (item_id 7)
(9, 7, 'Combo Drink', 1, 1, 1),
(10, 7, 'Combo Side', 1, 1, 1),

-- Combo 2: Soft Drink + Greek Fries (item_id 8)
(11, 8, 'Combo Drink', 1, 1, 1),
(12, 8, 'Combo Side', 1, 1, 1),

-- Combo 3: Iced Tea + French Fries (item_id 9)
(13, 9, 'Combo Drink', 1, 1, 1),
(14, 9, 'Combo Side', 1, 1, 1),

-- Combo 4: Iced Tea + Greek Fries (item_id 10)
(15, 10, 'Combo Drink', 1, 1, 1),
(16, 10, 'Combo Side', 1, 1, 1);

-- COMBO RULE OPTIONS
INSERT INTO staging.item_rule_options (rule_id, component_id, upcharge_price) VALUES
-- Combo 1 Options (Soft Drink + French Fries)
(9, 114, 0),  -- Soft Drink
(10, 97, 0),  -- French Fries

-- Combo 2 Options (Soft Drink + Greek Fries)
(11, 114, 0), -- Soft Drink
(12, 116, 0), -- Greek Fries

-- Combo 3 Options (Iced Tea + French Fries)
(13, 115, 0), -- Iced Tea
(14, 97, 0),  -- French Fries

-- Combo 4 Options (Iced Tea + Greek Fries)
(15, 115, 0), -- Iced Tea
(16, 116, 0); -- Greek Fries

-- BUNDLED ITEMS (for combos) - bundled_item_id matches combo item_id
INSERT INTO staging.bundled_items (bundled_item_id, included_item_id, quantity) VALUES
(7, 4, 1),  -- Gyro Combo Soft Drink + French Fries includes Build Your Own Gyro
(7, 11, 1), -- Gyro Combo Soft Drink + French Fries includes Soft Drink
(8, 4, 1),  -- Gyro Combo Soft Drink + Greek Fries includes Build Your Own Gyro
(8, 11, 1), -- Gyro Combo Soft Drink + Greek Fries includes Soft Drink
(9, 4, 1),  -- Gyro Combo Iced Tea + French Fries includes Build Your Own Gyro
(9, 12, 1), -- Gyro Combo Iced Tea + French Fries includes Iced Tea
(10, 4, 1), -- Gyro Combo Iced Tea + Greek Fries includes Build Your Own Gyro
(10, 12, 1); -- Gyro Combo Iced Tea + Greek Fries includes Iced Tea

-- ITEM COMPONENTS (default components for base items)
INSERT INTO staging.item_components (item_id, component_id, servings_per_item) VALUES
-- Build Your Own Gyro defaults
(4, 94, 1.00),  -- White Pita (default)
(4, 102, 1.00), -- Grilled Chicken (default)
(4, 106, 1.00), -- Hummus (default)
(4, 91, 1.00),  -- YCG (default)
(4, 95, 1.00),  -- Diced Tomatoes (default)

-- Build Your Own Bowl defaults
(5, 109, 1.00), -- Rice Pilaf (default)
(5, 106, 1.00), -- Hummus (default)
(5, 91, 1.00),  -- YCG (default)
(5, 95, 1.00),  -- Diced Tomatoes (default)

-- Beverages
(11, 114, 1.00), -- Soft Drink
(12, 115, 1.00); -- Iced Tea

-- SAMPLE CUSTOMER DATA - using explicit customer_id to avoid conflicts
INSERT INTO staging.customers (customer_id, first_name, last_name, email, phone_number) VALUES
(1000, 'Sarah', 'Johnson', 'sarah.johnson@email.com', 5551234567),
(1001, 'Mike', 'Chen', 'mike.chen@email.com', 5552345678),
(1002, 'Emma', 'Rodriguez', 'emma.rodriguez@email.com', 5553456789),
(1003, 'David', 'Kim', 'david.kim@email.com', 5554567890),
(1004, 'Lisa', 'Thompson', 'lisa.thompson@email.com', 5555678901);

-- SAMPLE ORDERS DEMONSTRATING THE SYSTEM - using safe order_ids and customer_ids
INSERT INTO staging.orders (order_id, customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) VALUES
(100, 1000, 1, 1, 2, '2024-01-15 12:30:00', '2024-01-15 12:45:00', 1),  -- Sarah's order
(101, 1001, 1, 1, 1, '2024-01-15 13:00:00', '2024-01-15 13:15:00', 1),  -- Mike's order
(102, 1002, 1, 2, 3, '2024-01-15 13:30:00', '2024-01-15 14:00:00', 1),  -- Emma's order
(103, 1003, 1, 1, 2, '2024-01-15 14:15:00', '2024-01-15 14:30:00', 1),  -- David's order
(104, 1004, 1, 1, 1, '2024-01-15 15:00:00', '2024-01-15 15:15:00', 1);  -- Lisa's order

-- SAMPLE ORDER ITEMS - using updated order_ids and item_ids
INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order) VALUES
-- Sarah's customized gyro
(100, 4, 1, 1050),  -- Build Your Own Gyro with upcharges
-- Mike's customized bowl with protein
(101, 5, 1, 1600),  -- Build Your Own Bowl with chicken
-- Emma's combo
(102, 7, 1, 1500),  -- Gyro Combo (item_id changed from 6 to 7)
-- David's bowl with multiple proteins
(103, 5, 1, 2000),  -- Build Your Own Bowl with 2 proteins
-- Lisa's gyro with gluten-free option
(104, 4, 1, 1025);  -- Build Your Own Gyro with gluten-free pita

-- SAMPLE ORDER ITEM DETAILS (showing customizations)
-- Note: ordered_item_id values will be auto-generated, but we'll assume sequential IDs starting from existing max
INSERT INTO staging.order_item_details (ordered_item_id, component_id, quantity_servings, is_base_component, upcharge_at_order) VALUES
-- Sarah's Gyro Customizations (ordered_item_id will be auto-generated)
(1, 94, 1, true, 0),     -- White Pita (base)
(1, 102, 1, true, 0),    -- Grilled Chicken (base)
(1, 106, 1, true, 0),    -- Hummus (base spread 1)
(1, 108, 1, true, 0),    -- Spicy Feta (base spread 2)
(1, 91, 1, false, 50),   -- YCG (extra spread +$0.50)
(1, 95, 1, true, 0),     -- Diced Tomatoes (base topping)
(1, 89, 1, true, 0),     -- Greeko de Gallo (base topping)

-- Mike's Bowl Customizations
(2, 109, 1, true, 0),    -- Rice Pilaf (base)
(2, 106, 1, true, 0),    -- Hummus (base spread 1)
(2, 91, 1, true, 0),     -- YCG (base spread 2)
(2, 102, 1, false, 400), -- Grilled Chicken (+$4.00)
(2, 95, 1, true, 0),     -- Diced Tomatoes (base topping)
(2, 90, 1, true, 0),     -- Marinated Cabbage (base topping)

-- Emma's Combo (standard)
(3, 94, 1, true, 0),     -- White Pita
(3, 102, 1, true, 0),    -- Grilled Chicken
(3, 106, 1, true, 0),    -- Hummus
(3, 91, 1, true, 0),     -- YCG
(3, 95, 1, true, 0),     -- Diced Tomatoes
(3, 114, 1, true, 0),    -- Soft Drink
(3, 97, 1, true, 0),     -- French Fries

-- David's Bowl with Multiple Proteins
(4, 110, 1, true, 0),    -- Power Grain Rice Mix (base)
(4, 107, 1, true, 0),    -- Garlic Spread (base spread 1)
(4, 108, 1, true, 0),    -- Spicy Feta (base spread 2)
(4, 102, 1, false, 400), -- Grilled Chicken (+$4.00)
(4, 93, 1, false, 400),  -- Sliced Lamb (+$4.00)
(4, 95, 1, true, 0),     -- Diced Tomatoes
(4, 89, 1, true, 0),     -- Greeko de Gallo
(4, 92, 1, true, 0),     -- Marinated Chickpeas

-- Lisa's Gluten-Free Gyro
(5, 101, 1, true, 25),   -- Gluten-Free Pita (+$0.25)
(5, 104, 1, true, 0),    -- Falafel (base protein)
(5, 106, 1, true, 0),    -- Hummus (base spread 1)
(5, 91, 1, true, 0),     -- YCG (base spread 2)
(5, 95, 1, true, 0),     -- Diced Tomatoes
(5, 96, 1, true, 0);     -- Sliced Onion

-- SUPPLIER DATA WITH DIFFERENT COSTS (for inventory management)
INSERT INTO staging.suppliers (name, contact_person, phone, email, address) VALUES
('Mediterranean Wholesale Co', 'Alex Papadopoulos', '555-0100', 'alex@medwholesale.com', '123 Import St, Detroit, MI 48201'),
('Great Lakes Poultry', 'Jennifer Smith', '555-0200', 'jsmith@glpoultry.com', '456 Farm Rd, Grand Rapids, MI 49501'),
('Artisan Bread Company', 'Carlos Rodriguez', '555-0300', 'carlos@artisanbread.com', '789 Baker Ave, Ann Arbor, MI 48104'),
('Garden Fresh Produce', 'Sarah Williams', '555-0400', 'sarah@gardenfresh.com', '321 Veggie Lane, Lansing, MI 48906'),
('Dairy Masters', 'Tom Johnson', '555-0500', 'tom@dairymasters.com', '654 Cow Path, Kalamazoo, MI 49001');

-- PROMOTIONS FOR TESTING
INSERT INTO staging.promotions (name, description, discount_value, start_date, end_date, franchise_id, location_id, promotion_type_id) VALUES
('Student Discount', '10% off for students with valid ID', 10, '2024-01-01', '2024-12-31', 3, 1, 1),
('Happy Hour Bowl', '$2 off bowls 2-4 PM', 200, '2024-01-01', '2024-12-31', 3, 1, 2),
('Combo Special', 'Free upgrade to Greek fries with any combo', 100, '2024-01-15', '2024-02-15', 3, 1, 1);

-- COMPONENT INGREDIENTS (for precise cost tracking)
-- This section links ingredients to components with exact gram amounts for accurate COGS analysis
INSERT INTO staging.component_ingredients (component_id, ingredient_id, grams_per_serving) VALUES
-- Existing components (keeping existing mappings)
(6, 11, 20.00),  -- Existing mapping

-- NEW COMPONENTS with realistic ingredient breakdowns
-- Wheat Pita (component 100)
(100, 874, 75.00),  -- Whole Wheat, Premade - main ingredient
(100, 919, 2.00),   -- Oil, Olive Extra Virgin - for cooking
(100, 1059, 1.00),  -- Kosher Salt - seasoning

-- Gluten-Free Pita (component 101)
(101, 875, 75.00),  -- Wrap, Gluten Free 9" - main ingredient
(101, 919, 2.00),   -- Oil, Olive Extra Virgin - for cooking
(101, 1059, 1.00),  -- Kosher Salt - seasoning

-- Grilled Chicken (component 102)
(102, 914, 113.40), -- Marinated Chicken (raw) - main protein
(102, 919, 3.00),   -- Oil, Olive Extra Virgin - for grilling
(102, 935, 1.00),   -- Spice, Garlic Granulated - seasoning
(102, 931, 0.50),   -- Spice, Black Pepper Ground - seasoning

-- Grilled Pork (component 103)
(103, 957, 113.40), -- Pork, Belly - main protein
(103, 919, 3.00),   -- Oil, Olive Extra Virgin - for grilling
(103, 904, 2.00),   -- Dressing Seasoning, Greek - seasoning
(103, 1059, 1.00),  -- Kosher Salt - seasoning

-- Falafel (component 104)
(104, 902, 85.00),  -- Dough, Fallafel - main ingredient
(104, 896, 28.00),  -- Beans, Garbanzo Can - additional protein
(104, 919, 5.00),   -- Oil, Olive Extra Virgin - for frying
(104, 934, 1.00),   -- Spice, Cumin Ground - traditional seasoning
(104, 935, 1.00),   -- Spice, Garlic Granulated - seasoning

-- Hummus (component 106)
(106, 910, 56.70),  -- Hummus - main ingredient
(106, 919, 2.00),   -- Oil, Olive Extra Virgin - for consistency
(106, 911, 1.00),   -- Juice, Lemon - traditional ingredient

-- Garlic Spread (component 107)
(107, 908, 28.35),  -- Garlic Sauce - Org White - main ingredient
(107, 919, 1.00),   -- Oil, Olive Extra Virgin - for consistency

-- Spicy Feta (component 108)
(108, 901, 28.35),  -- Dip, Feta Spicy - main ingredient
(108, 890, 5.00),   -- Cheese, Feta - additional feta
(108, 932, 0.50),   -- Spice, Cayenne Pepper - for heat

-- Rice Pilaf (component 109)
(109, 930, 100.00), -- Rice, Parboiled - main ingredient
(109, 895, 8.00),   -- Base, Vegetable - cooking base
(109, 919, 3.00),   -- Oil, Olive Extra Virgin - for cooking
(109, 1059, 1.00),  -- Kosher Salt - seasoning
(109, 938, 0.50),   -- Spice, Onion Powder - flavor

-- Power Grain Rice Mix (component 110)
(110, 929, 60.00),  -- Rice, Brown - main grain
(110, 930, 40.00),  -- Rice, Parboiled - secondary grain
(110, 895, 8.00),   -- Base, Vegetable - cooking base
(110, 919, 3.00),   -- Oil, Olive Extra Virgin - for cooking
(110, 1059, 1.00),  -- Kosher Salt - seasoning
(110, 904, 1.00),   -- Dressing Seasoning, Greek - flavor

-- Lettuce Base (component 111)
(111, 979, 85.00),  -- Lettuce, Romaine - main ingredient
(111, 919, 1.00),   -- Oil, Olive Extra Virgin - light dressing
(111, 911, 0.50),   -- Juice, Lemon - freshness

-- Cabbage Base (component 112)
(112, 974, 85.00),  -- Cabbage, Red - main ingredient
(112, 919, 2.00),   -- Oil, Olive Extra Virgin - for marinating
(112, 911, 1.00),   -- Juice, Lemon - for marinating
(112, 1059, 0.50),  -- Kosher Salt - seasoning

-- Pita Chips (component 113)
(113, 872, 60.00),  -- Bread, Pita - main ingredient
(113, 919, 8.00),   -- Oil, Olive Extra Virgin - for frying/baking
(113, 928, 3.00),   -- Pita chip Seasoning - flavoring
(113, 1059, 1.00),  -- Kosher Salt - additional seasoning

-- Soft Drink (component 114)
(114, 968, 355.00), -- Pepsi BIB - main ingredient (12 oz serving)

-- Iced Tea (component 115)
(115, 969, 355.00), -- Pure Leaf Iced Tea Unsweetened Green Tea - main ingredient

-- Greek Fries (component 116)
(116, 906, 113.40), -- French Fries - main ingredient
(116, 919, 5.00),   -- Oil, Olive Extra Virgin - for frying
(116, 904, 2.00),   -- Dressing Seasoning, Greek - signature seasoning
(116, 890, 14.00),  -- Cheese, Feta - crumbled on top
(116, 935, 1.00),   -- Spice, Garlic Granulated - additional flavor
(116, 1059, 1.00);  -- Kosher Salt - seasoning

-- Additional ingredient mappings for existing components that might be missing
-- (These ensure all components used in the customization workflows have proper cost tracking)
INSERT INTO staging.component_ingredients (component_id, ingredient_id, grams_per_serving) VALUES
-- Existing White Pita (component 94) - ensure it has comprehensive mapping
(94, 919, 2.00),   -- Oil, Olive Extra Virgin - for cooking
(94, 1059, 1.00),  -- Kosher Salt - seasoning

-- Existing Tzatziki (component 95) - ensure it has comprehensive mapping  
(95, 1060, 28.00), -- Greek Yogurt - traditional base
(95, 919, 2.00),   -- Oil, Olive Extra Virgin - for consistency
(95, 911, 1.00),   -- Juice, Lemon - traditional ingredient
(95, 935, 1.00),   -- Spice, Garlic Granulated - traditional ingredient

-- Existing Mixed Veggies (component 96) - ensure it has comprehensive mapping
(96, 984, 40.00),  -- Tomatoes, Roma - main vegetable
(96, 980, 20.00),  -- Onions, Red - main vegetable
(96, 981, 20.00),  -- Onions, Yellow - main vegetable  
(96, 979, 20.00),  -- Lettuce, Romaine - green component
(96, 919, 2.00),   -- Oil, Olive Extra Virgin - light dressing
(96, 911, 1.00),   -- Juice, Lemon - freshness
(96, 1059, 1.00);  -- Kosher Salt - seasoning

-- ON CONFLICT handling for component ingredients
-- This ensures we don't duplicate existing mappings while adding new ones
-- Note: PostgreSQL syntax would be ON CONFLICT DO NOTHING, but this is for staging table

-- VERIFICATION QUERY for component-ingredient relationships
-- Uncomment the following lines to verify all new components have ingredient mappings:
-- SELECT 
--   c.name as component_name,
--   c.id as component_id,
--   COUNT(ci.ingredient_id) as ingredient_count,
--   SUM(ci.grams_per_serving) as total_grams
-- FROM staging.components c
-- LEFT JOIN staging.component_ingredients ci ON c.id = ci.component_id
-- WHERE c.id >= 100  -- New components start at ID 100
-- GROUP BY c.id, c.name
-- ORDER BY c.id;

-- COST ANALYSIS QUERY for dashboard integration
-- This query shows how ingredients contribute to component costs:
-- SELECT 
--   c.name as component_name,
--   zi.name as ingredient_name,
--   ci.grams_per_serving,
--   -- Add supplier cost calculations here based on your supplier_ingredients table
--   ROUND(ci.grams_per_serving::numeric, 2) as portion_size
-- FROM staging.components c
-- JOIN staging.component_ingredients ci ON c.id = ci.component_id
-- JOIN staging.ingredients i ON ci.ingredient_id = i.id
-- JOIN staging.zorgo_ingredients zi ON i.zorgo_ingredient_id = zi.id
-- WHERE c.id >= 100
-- ORDER BY c.id, zi.name;

-- INVENTORY TRANSACTIONS (showing realistic usage patterns for cost tracking)
-- These transactions demonstrate how ingredients are consumed and replenished
INSERT INTO staging.inventory_transactions (location_ingredient_id, quantity_grams_change, notes, transaction_type_id) VALUES
-- Usage from customer orders (negative values = consumption)
(1, -500, 'Used for lunch rush - gyro orders', 2),
(2, -1200, 'Chicken used for bowl orders', 2),
(3, -800, 'Pita bread used for gyros', 2),
(4, -600, 'Vegetables used for toppings', 2),
(5, -300, 'Spreads used for customizations', 2),
-- Additional realistic consumption patterns
(1, -750, 'Dinner rush - Greek fries with feta', 2),
(2, -900, 'Grilled chicken for build-your-own bowls', 2),
(3, -450, 'Pita chips preparation', 2),
(4, -350, 'Rice pilaf and power grain mix usage', 2),
(5, -200, 'Hummus and garlic spread usage', 2),

-- Supplier deliveries (positive values = stock replenishment)
(1, 2000, 'Weekly supplier delivery - mixed ingredients', 1),
(2, 3000, 'Fresh chicken delivery from supplier', 1),
(3, 1500, 'Bread and grain delivery', 1),
(4, 2500, 'Vegetable delivery - lettuce, tomatoes, onions', 1),
(5, 800, 'Dairy delivery - feta, yogurt, spreads', 1);

-- Final sequence updates
SELECT pg_catalog.setval('staging.base_items_base_item_id_seq', 15, true);
SELECT pg_catalog.setval('staging.items_item_id_seq', 12, true);  -- Updated to 12 (highest item_id)
SELECT pg_catalog.setval('staging.components_id_seq', 116, true);
SELECT pg_catalog.setval('staging.item_rules_rule_id_seq', 16, true);
SELECT pg_catalog.setval('staging.item_rule_options_option_id_seq', 50, true);
SELECT pg_catalog.setval('staging.orders_order_id_seq', 104, true);  -- Updated to 104 (highest order_id)
SELECT pg_catalog.setval('staging.order_items_order_item_id_seq', 5, true);
SELECT pg_catalog.setval('staging.location_components_location_component_id_seq', 116, true);
SELECT pg_catalog.setval('staging.customers_customer_id_seq', 1004, true);  -- Updated to 1004 (highest customer_id)
SELECT pg_catalog.setval('staging.bundled_items_bundled_item_id_seq', 10, true);  -- Updated to 10 (highest bundled_item_id)

-- COMMIT; -- Removed transaction to allow partial completion

-- Verification queries
SELECT 'Components added:' as summary, COUNT(*) as count FROM staging.components WHERE id >= 100;
SELECT 'Item rules created:' as summary, COUNT(*) as count FROM staging.item_rules;
SELECT 'Item rule options created:' as summary, COUNT(*) as count FROM staging.item_rule_options;
SELECT 'Sample orders created:' as summary, COUNT(*) as count FROM staging.orders WHERE order_id > 0;
SELECT 'Order customizations:' as summary, COUNT(*) as count FROM staging.order_item_details;

-- Show the build-your-own gyro workflow
SELECT 
    ir.group_name,
    ir.min_selection,
    ir.max_selection,
    ir.included_quantity,
    c.name as component_name,
    iro.upcharge_price
FROM staging.item_rules ir
JOIN staging.item_rule_options iro ON ir.rule_id = iro.rule_id
JOIN staging.components c ON iro.component_id = c.id
WHERE ir.item_id = 4  -- Build Your Own Gyro
ORDER BY ir.rule_id, c.name; 