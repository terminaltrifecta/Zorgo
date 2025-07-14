-- COMPREHENSIVE SAMPLE DATA FOR ZESTIA GREEK STREET FOOD
-- Demonstrates item rules system for customizable gyros and bowls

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
-- Combo Options
(6, 10, 'Gyro Combo - Soft Drink + French Fries', 1500, 3),  -- $15.00
(7, 11, 'Gyro Combo - Soft Drink + Greek Fries', 1600, 3),   -- $16.00
(8, 12, 'Gyro Combo - Iced Tea + French Fries', 1450, 3),    -- $14.50
(9, 13, 'Gyro Combo - Iced Tea + Greek Fries', 1550, 3),     -- $15.50
-- Beverages
(10, 14, 'Soft Drink', 250, 3),  -- $2.50
(11, 15, 'Iced Tea', 200, 3);    -- $2.00

-- ITEM RULES FOR BUILD YOUR OWN GYRO (specifying explicit rule_ids)
-- Rule 1: Choose Pita (Required - exactly 1)
INSERT INTO staging.item_rules (rule_id, item_id, group_name, min_selection, max_selection, included_quantity) VALUES
(1, 4, 'Pita Selection', 1, 1, 1),
(2, 4, 'Protein Selection', 1, 1, 1),
(3, 4, 'Spread Selection', 1, 10, 2),  -- First 2 included, can choose up to 10
(4, 4, 'Topping Selection', 1, 20, 20); -- Unlimited toppings included

-- ITEM RULE OPTIONS FOR BUILD YOUR OWN GYRO
-- Pita Options (no upcharge - all included)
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
-- Note: The pricing logic for "extras after 2" would be handled in the application layer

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
-- Base Options (no upcharge - all included)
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
-- Combo 1: Soft Drink + French Fries
(9, 6, 'Combo Drink', 1, 1, 1),
(10, 6, 'Combo Side', 1, 1, 1),

-- Combo 2: Soft Drink + Greek Fries  
(11, 7, 'Combo Drink', 1, 1, 1),
(12, 7, 'Combo Side', 1, 1, 1),

-- Combo 3: Iced Tea + French Fries
(13, 8, 'Combo Drink', 1, 1, 1),
(14, 8, 'Combo Side', 1, 1, 1),

-- Combo 4: Iced Tea + Greek Fries
(15, 9, 'Combo Drink', 1, 1, 1),
(16, 9, 'Combo Side', 1, 1, 1);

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

-- BUNDLED ITEMS (for combos) 
INSERT INTO staging.bundled_items (bundled_item_id, included_item_id, quantity) VALUES
(6, 4, 1),  -- Gyro Combo includes Build Your Own Gyro
(6, 10, 1), -- Gyro Combo includes Soft Drink
(7, 4, 1),  -- Greek Fries Combo includes Build Your Own Gyro
(7, 10, 1), -- Greek Fries Combo includes Soft Drink
(8, 4, 1),  -- Iced Tea Combo includes Build Your Own Gyro
(8, 11, 1), -- Iced Tea Combo includes Iced Tea
(9, 4, 1),  -- Iced Tea Greek Fries Combo includes Build Your Own Gyro
(9, 11, 1); -- Iced Tea Greek Fries Combo includes Iced Tea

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
(10, 114, 1.00), -- Soft Drink
(11, 115, 1.00); -- Iced Tea

-- SAMPLE CUSTOMER DATA
INSERT INTO staging.customers (first_name, last_name, email, phone_number) VALUES
('Sarah', 'Johnson', 'sarah.johnson@email.com', 5551234567),
('Mike', 'Chen', 'mike.chen@email.com', 5552345678),
('Emma', 'Rodriguez', 'emma.rodriguez@email.com', 5553456789),
('David', 'Kim', 'david.kim@email.com', 5554567890),
('Lisa', 'Thompson', 'lisa.thompson@email.com', 5555678901);

-- SAMPLE ORDERS DEMONSTRATING THE SYSTEM
INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) VALUES
(1, 1, 1, 2, '2024-01-15 12:30:00', '2024-01-15 12:45:00', 1),  -- Sarah's order
(2, 1, 1, 1, '2024-01-15 13:00:00', '2024-01-15 13:15:00', 1),  -- Mike's order
(3, 1, 2, 3, '2024-01-15 13:30:00', '2024-01-15 14:00:00', 1),  -- Emma's order
(4, 1, 1, 2, '2024-01-15 14:15:00', '2024-01-15 14:30:00', 1),  -- David's order
(5, 1, 1, 1, '2024-01-15 15:00:00', '2024-01-15 15:15:00', 1);  -- Lisa's order

-- SAMPLE ORDER ITEMS
INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order) VALUES
-- Sarah's customized gyro
(1, 4, 1, 1050),  -- Build Your Own Gyro with upcharges
-- Mike's customized bowl with protein
(2, 5, 1, 1600),  -- Build Your Own Bowl with chicken
-- Emma's combo
(3, 6, 1, 1500),  -- Gyro Combo
-- David's bowl with multiple proteins
(4, 5, 1, 2000),  -- Build Your Own Bowl with 2 proteins
-- Lisa's gyro with gluten-free option
(5, 4, 1, 1025);  -- Build Your Own Gyro with gluten-free pita

-- SAMPLE ORDER ITEM DETAILS (showing customizations)
INSERT INTO staging.order_item_details (ordered_item_id, component_id, quantity_servings, is_base_component, upcharge_at_order) VALUES
-- Sarah's Gyro Customizations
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

-- INGREDIENT COSTS BY SUPPLIER (for cost analysis)
INSERT INTO staging.ingredient_transactions (location_ingredient_id, quantity_grams_change, notes, transaction_type_id) VALUES
(1, 5000, 'Weekly delivery from Mediterranean Wholesale Co', 1),
(2, 3000, 'Fresh chicken delivery from Great Lakes Poultry', 1),
(3, 2000, 'Artisan pita bread delivery', 1),
(4, 8000, 'Produce delivery from Garden Fresh', 1),
(5, 2500, 'Dairy delivery from Dairy Masters', 1);

-- PROMOTIONS FOR TESTING
INSERT INTO staging.promotions (name, description, discount_value, start_date, end_date, franchise_id, location_id, promotion_type_id) VALUES
('Student Discount', '10% off for students with valid ID', 10, '2024-01-01', '2024-12-31', 3, 1, 1),
('Happy Hour Bowl', '$2 off bowls 2-4 PM', 200, '2024-01-01', '2024-12-31', 3, 1, 2),
('Combo Special', 'Free upgrade to Greek fries with any combo', 100, '2024-01-15', '2024-02-15', 3, 1, 1);

-- =====================================================
-- COMPONENT INGREDIENTS (for precise cost tracking)
-- =====================================================
-- This is the CRITICAL section for your inventory dashboard
-- Links each component to its constituent ingredients with exact gram amounts
-- Enables precise COGS (Cost of Goods Sold) analysis

-- IMPORTANT: These ingredient IDs are from your actual zorgo_ingredients table
-- Each component can have multiple ingredients for realistic cost breakdown

INSERT INTO staging.component_ingredients (component_id, ingredient_id, grams_per_serving) VALUES
-- Existing components (keeping existing mappings)
(6, 11, 20.00),  -- Existing mapping from current data

-- =====================================================
-- NEW COMPONENTS with realistic ingredient breakdowns
-- =====================================================

-- Wheat Pita (component 100)
(100, 874, 75.00),  -- Whole Wheat, Premade - main ingredient
(100, 919, 2.00),   -- Oil, Olive Extra Virgin - for cooking
(100, 1059, 1.00),  -- Kosher Salt - seasoning
-- Total: 78g per serving

-- Gluten-Free Pita (component 101) 
(101, 875, 75.00),  -- Wrap, Gluten Free 9" - main ingredient
(101, 919, 2.00),   -- Oil, Olive Extra Virgin - for cooking
(101, 1059, 1.00),  -- Kosher Salt - seasoning
-- Total: 78g per serving

-- Grilled Chicken (component 102)
(102, 914, 113.40), -- Marinated Chicken (raw) - main protein (4 oz cooked)
(102, 919, 3.00),   -- Oil, Olive Extra Virgin - for grilling
(102, 935, 1.00),   -- Spice, Garlic Granulated - seasoning
(102, 931, 0.50),   -- Spice, Black Pepper Ground - seasoning
-- Total: 117.9g per serving

-- Grilled Pork (component 103)
(103, 957, 113.40), -- Pork, Belly - main protein (4 oz cooked)
(103, 919, 3.00),   -- Oil, Olive Extra Virgin - for grilling
(103, 904, 2.00),   -- Dressing Seasoning, Greek - authentic seasoning
(103, 1059, 1.00),  -- Kosher Salt - seasoning
-- Total: 119.4g per serving

-- Falafel (component 104)
(104, 902, 85.00),  -- Dough, Fallafel - main ingredient
(104, 896, 28.00),  -- Beans, Garbanzo Can - additional protein/texture
(104, 919, 5.00),   -- Oil, Olive Extra Virgin - for frying
(104, 934, 1.00),   -- Spice, Cumin Ground - traditional Middle Eastern seasoning
(104, 935, 1.00),   -- Spice, Garlic Granulated - seasoning
-- Total: 120g per serving

-- Hummus (component 106)
(106, 910, 56.70),  -- Hummus - main ingredient (2 oz serving)
(106, 919, 2.00),   -- Oil, Olive Extra Virgin - for consistency and flavor
(106, 911, 1.00),   -- Juice, Lemon - traditional ingredient for brightness
-- Total: 59.7g per serving

-- Garlic Spread (component 107)
(107, 908, 28.35),  -- Garlic Sauce - Org White - main ingredient (1 oz serving)
(107, 919, 1.00),   -- Oil, Olive Extra Virgin - for consistency
-- Total: 29.35g per serving

-- Spicy Feta (component 108)
(108, 901, 28.35),  -- Dip, Feta Spicy - main ingredient (1 oz serving)
(108, 890, 5.00),   -- Cheese, Feta - additional crumbled feta for texture
(108, 932, 0.50),   -- Spice, Cayenne Pepper - for heat level
-- Total: 33.85g per serving

-- Rice Pilaf (component 109)
(109, 930, 100.00), -- Rice, Parboiled - main grain (about 1/2 cup cooked)
(109, 895, 8.00),   -- Base, Vegetable - cooking base for flavor
(109, 919, 3.00),   -- Oil, Olive Extra Virgin - for cooking
(109, 1059, 1.00),  -- Kosher Salt - seasoning
(109, 938, 0.50),   -- Spice, Onion Powder - flavor enhancement
-- Total: 112.5g per serving

-- Power Grain Rice Mix (component 110)
(110, 929, 60.00),  -- Rice, Brown - main grain (healthier option)
(110, 930, 40.00),  -- Rice, Parboiled - secondary grain for texture
(110, 895, 8.00),   -- Base, Vegetable - cooking base
(110, 919, 3.00),   -- Oil, Olive Extra Virgin - for cooking
(110, 1059, 1.00),  -- Kosher Salt - seasoning
(110, 904, 1.00),   -- Dressing Seasoning, Greek - signature flavor
-- Total: 113g per serving

-- Lettuce Base (component 111)
(111, 979, 85.00),  -- Lettuce, Romaine - main ingredient (about 3 cups)
(111, 919, 1.00),   -- Oil, Olive Extra Virgin - light dressing
(111, 911, 0.50),   -- Juice, Lemon - freshness
-- Total: 86.5g per serving

-- Cabbage Base (component 112) 
(112, 974, 85.00),  -- Cabbage, Red - main ingredient (marinated)
(112, 919, 2.00),   -- Oil, Olive Extra Virgin - for marinating
(112, 911, 1.00),   -- Juice, Lemon - for marinating/pickling effect
(112, 1059, 0.50),  -- Kosher Salt - seasoning for marinating
-- Total: 88.5g per serving

-- Pita Chips (component 113)
(113, 872, 60.00),  -- Bread, Pita - main ingredient (cut and fried/baked)
(113, 919, 8.00),   -- Oil, Olive Extra Virgin - for frying/baking
(113, 928, 3.00),   -- Pita chip Seasoning - specialized flavoring
(113, 1059, 1.00),  -- Kosher Salt - additional seasoning
-- Total: 72g per serving

-- Soft Drink (component 114)
(114, 968, 355.00), -- Pepsi BIB - main ingredient (12 oz serving)
-- Total: 355g per serving

-- Iced Tea (component 115)
(115, 969, 355.00), -- Pure Leaf Iced Tea Unsweetened Green Tea - main ingredient
-- Total: 355g per serving

-- Greek Fries (component 116) - Signature item with multiple ingredients
(116, 906, 113.40), -- French Fries - main ingredient (4 oz serving)
(116, 919, 5.00),   -- Oil, Olive Extra Virgin - for frying
(116, 904, 2.00),   -- Dressing Seasoning, Greek - signature seasoning
(116, 890, 14.00),  -- Cheese, Feta - crumbled on top (0.5 oz)
(116, 935, 1.00),   -- Spice, Garlic Granulated - additional flavor
(116, 1059, 1.00);  -- Kosher Salt - seasoning
-- Total: 136.4g per serving

-- =====================================================
-- ENHANCED MAPPINGS for existing components
-- =====================================================
-- These ensure existing components have comprehensive ingredient tracking
-- Critical for accurate cost analysis of your current menu items

INSERT INTO staging.component_ingredients (component_id, ingredient_id, grams_per_serving) VALUES
-- Existing White Pita (component 94) - add missing cost components
(94, 919, 2.00),   -- Oil, Olive Extra Virgin - for cooking
(94, 1059, 1.00),  -- Kosher Salt - seasoning

-- Existing Tzatziki (component 95) - add traditional ingredients
(95, 1060, 28.00), -- Greek Yogurt - traditional base (not just pre-made sauce)
(95, 919, 2.00),   -- Oil, Olive Extra Virgin - for consistency
(95, 911, 1.00),   -- Juice, Lemon - traditional ingredient
(95, 935, 1.00),   -- Spice, Garlic Granulated - traditional ingredient

-- Existing Mixed Veggies (component 96) - break down into constituent vegetables
(96, 984, 40.00),  -- Tomatoes, Roma - main vegetable
(96, 980, 20.00),  -- Onions, Red - main vegetable
(96, 981, 20.00),  -- Onions, Yellow - main vegetable  
(96, 979, 20.00),  -- Lettuce, Romaine - green component
(96, 919, 2.00),   -- Oil, Olive Extra Virgin - light dressing
(96, 911, 1.00),   -- Juice, Lemon - freshness
(96, 1059, 1.00);  -- Kosher Salt - seasoning

-- =====================================================
-- DASHBOARD INTEGRATION NOTES
-- =====================================================
-- The above mappings enable your inventory dashboard to:
-- 1. Calculate precise COGS per component
-- 2. Track ingredient usage patterns
-- 3. Identify cost drivers for each menu item
-- 4. Compare supplier costs for the same ingredient
-- 5. Analyze profitability at the component level
-- 6. Forecast ingredient needs based on menu item sales

-- Example dashboard queries (uncomment to use):
-- 
-- Component ingredient breakdown:
-- SELECT 
--   c.name as component_name,
--   COUNT(ci.ingredient_id) as ingredient_count,
--   SUM(ci.grams_per_serving) as total_grams,
--   ARRAY_AGG(zi.name) as ingredient_names
-- FROM staging.components c
-- JOIN staging.component_ingredients ci ON c.id = ci.component_id
-- JOIN staging.ingredients i ON ci.ingredient_id = i.id
-- JOIN staging.zorgo_ingredients zi ON i.zorgo_ingredient_id = zi.id
-- WHERE c.id >= 100
-- GROUP BY c.id, c.name
-- ORDER BY total_grams DESC;
--
-- Cost per component (requires supplier cost data):
-- SELECT 
--   c.name as component_name,
--   zi.name as ingredient_name,
--   ci.grams_per_serving,
--   si.cost_per_gram,
--   (ci.grams_per_serving * si.cost_per_gram) as ingredient_cost
-- FROM staging.components c
-- JOIN staging.component_ingredients ci ON c.id = ci.component_id
-- JOIN staging.ingredients i ON ci.ingredient_id = i.id
-- JOIN staging.zorgo_ingredients zi ON i.zorgo_ingredient_id = zi.id
-- JOIN staging.supplier_ingredients si ON i.id = si.ingredient_id
-- WHERE c.id >= 100
-- ORDER BY ingredient_cost DESC;

-- Final sequence updates
SELECT pg_catalog.setval('staging.base_items_base_item_id_seq', 15, true);
SELECT pg_catalog.setval('staging.items_item_id_seq', 11, true);
SELECT pg_catalog.setval('staging.components_id_seq', 116, true);
SELECT pg_catalog.setval('staging.item_rules_rule_id_seq', 16, true);
SELECT pg_catalog.setval('staging.item_rule_options_option_id_seq', 50, true);
SELECT pg_catalog.setval('staging.orders_order_id_seq', 5, true);
SELECT pg_catalog.setval('staging.order_items_order_item_id_seq', 5, true);
SELECT pg_catalog.setval('staging.location_components_location_component_id_seq', 116, true); 