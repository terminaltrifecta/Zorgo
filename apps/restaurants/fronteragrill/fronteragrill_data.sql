-- Frontera Grill Data Migration Script
-- REVISED: Deletes previous entries (range 200+) and reconstructs data with correct naming, structure, and rules.

BEGIN;

-- 0. Cleanup Previous Data (Range 200+)
-- We delete in reverse order of dependencies to avoid FK constraints
DELETE FROM public.rule_components WHERE rule_id >= 200;
DELETE FROM public.rule_items WHERE rule_id >= 200;
DELETE FROM public.item_rules WHERE rule_id >= 200;
DELETE FROM public.items WHERE item_id >= 200;
DELETE FROM public.base_items WHERE base_item_id >= 200;
DELETE FROM public.components WHERE id >= 200;
-- Don't delete Franchise/Location/Categories if they might be used, or check if we inserted them.
-- Assuming we want to reset them to ensure correctness.
-- Categories 20-30
DELETE FROM public.categories WHERE category_id BETWEEN 20 AND 30;
-- Franchise 2 and Location 2 (or 5 based on user input, user said they updated it, let's assume we want to fix it now to what user provided)
-- User mentioned "I updates this script to use the right franchise id and location id".
-- Checking file content, user set Franchise 2, Location 5.
-- We will use Franchise 2, Location 5.

-- 1. Create Franchise (ID 2)
INSERT INTO public.franchises (franchise_id, name)
OVERRIDING SYSTEM VALUE
VALUES (2, 'Frontera Grill')
ON CONFLICT (franchise_id) DO NOTHING;

-- 2. Create Location (ID 5) - User specified
INSERT INTO public.locations (location_id, name, franchise_id, address)
OVERRIDING SYSTEM VALUE
VALUES (5, 'Frontera Grill - Main', 2, '15318 E Jefferson Ave, Grosse Pointe Park, MI 48230')
ON CONFLICT (location_id) DO UPDATE SET address = EXCLUDED.address; 

-- 3. Create Categories (IDs 20-30)
INSERT INTO public.categories (category_id, franchise_id, name)
OVERRIDING SYSTEM VALUE
VALUES 
(20, 2, 'Appetizers'),
(21, 2, 'Breakfast'),
(22, 2, 'Quesadillas'),
(23, 2, 'Burritos'),
(24, 2, 'Especialidades'),
(25, 2, 'Burgers'),
(26, 2, 'Salads'),
(27, 2, 'Tacos'),
(28, 2, 'Dessert'),
(29, 2, 'Beverages'),
(30, 2, 'Extras')
ON CONFLICT (category_id) DO NOTHING;

-- 4. Create Components (Tangible items only)
-- IDs 200+
INSERT INTO public.components (id, franchise_id, name, component_type_id, serving_weight, in_container)
OVERRIDING SYSTEM VALUE
VALUES
-- Proteins (Used in items/rules)
(200, 2, 'Chicken', 1, 85, true),
(201, 2, 'Steak', 1, 85, true),
(202, 2, 'Ground Beef', 1, 85, true),
(203, 2, 'Pork', 1, 85, true),
(204, 2, 'Chorizo', 1, 60, true),
(205, 2, 'Shrimp', 1, 70, true),
(206, 2, 'Pastor', 1, 85, true),
(207, 2, 'Suadero', 1, 85, true),
(208, 2, 'Bacon', 1, 30, true),
(209, 2, 'Eggs', 1, 100, true),
(210, 2, 'Carnitas', 1, 85, true),

-- Shells (For Taco Rules)
(229, 2, 'Flour Tortilla', 6, 40, false),
(230, 2, 'Corn Tortilla', 6, 25, false),
(231, 2, 'Hard Shell', 6, 15, false),

-- Sides/Extras (For Dinner Upgrades etc)
(250, 2, 'Rice & Beans Side', 5, 200, true),
(235, 2, 'Ice Cream', 5, 100, true)
ON CONFLICT (id) DO NOTHING;

-- 5. Create Base Items & Items (IDs 200+)
-- Correct naming: Item Name includes size/variant if applicable. 
-- Tacos: Specific items for each meat.

INSERT INTO public.base_items (base_item_id, franchise_id, name, category_id)
OVERRIDING SYSTEM VALUE
VALUES
-- Appetizers
(200, 2, 'Spinach Dip', 20),
(201, 2, 'Botana', 20),
(202, 2, 'Choriqueso & Chips', 20),
(203, 2, 'Fronteras Trio', 20),
(204, 2, 'Guacamole & Chips', 20),
(205, 2, 'Chips & Salsa', 20),
(206, 2, 'Chips & Queso', 20),
(207, 2, 'Wing Dings & Fries', 20),
(208, 2, 'Chicken Tenders & Fries', 20),

-- Breakfast
(209, 2, 'Easy Morning', 21),
(210, 2, 'Egg Quesadilla', 21),
(211, 2, 'Chorizo Egg Tacos', 21),
(212, 2, 'Chorizo Egg Burrito', 21),
(213, 2, 'Chilaquiles', 21),
(214, 2, 'Hashbrown Burrito', 21),

-- Quesadillas
(215, 2, 'Chicken Quesadilla', 22),
(216, 2, 'BBQ Chicken Quesadilla', 22),
(217, 2, 'Cheese Quesadilla', 22),
(218, 2, 'California Quesadilla', 22),
(219, 2, 'Carne Asada Quesadilla', 22),
(220, 2, 'Shrimp Quesadilla', 22),

-- Burritos
(221, 2, 'Tinga Burrito', 23),
(222, 2, 'Baja Burrito', 23),
(223, 2, 'Veggie Burrito', 23),
(224, 2, 'Traditional Burrito', 23),
(225, 2, 'Beef and Cheese Burrito', 23),
(226, 2, 'Wet Burrito', 23),
(227, 2, 'Burrito Supreme', 23),
(228, 2, 'Bean Burrito', 23),

-- Especialidades
(229, 2, 'Crunch Wrap', 24),
(230, 2, 'Nacho Supreme', 24),
(231, 2, 'Asada Fries', 24),
(232, 2, 'Sizzling Fajitas', 24),
(233, 2, 'Mixed Sizzling Fajitas', 24),
(234, 2, 'Birria Tacos Combo', 24),
(235, 2, 'Shrimp Tacos Combo', 24),
(236, 2, 'Fish Tacos Combo', 24),
(237, 2, 'Enchilada Dinner', 24),
(238, 2, 'Taco Dinner', 24),
(239, 2, 'Asada Dinner', 24),
(240, 2, 'Fronteras Dinner', 24),
(241, 2, 'Chimichanga Dinner', 24),
(242, 2, 'Taco Bowl', 24),
(243, 2, 'Birria Ramen Noodles', 24),
(244, 2, 'Shrimp Tostada', 24),
(245, 2, 'Tinga Tostada', 24),
(246, 2, 'Quesabirria', 24),

-- Burgers
(247, 2, 'Original Burger', 25),
(248, 2, 'Double Cheeseburger', 25),
(249, 2, 'Jalapeno Burger', 25),
(250, 2, 'BBQ Burger', 25),
(251, 2, 'Mushroom Burger', 25),

-- Salads
(252, 2, 'Taco Salad', 26),
(253, 2, 'Caesar Salad', 26),
(254, 2, 'Greek Salad', 26),
(255, 2, 'Grilled Chicken Salad', 26),

-- Tacos (Base Items for specific meats)
(256, 2, 'Carnitas Taco', 27),
(257, 2, 'Ground Beef Taco', 27),
(258, 2, 'Grilled Chicken Taco', 27),
(259, 2, 'Carne Asada Taco', 27),
(260, 2, 'Suadero Taco', 27),
(261, 2, 'Al Pastor Taco', 27),
(262, 2, 'Chorizo Taco', 27),

-- Dessert
(263, 2, 'Tres Leches Cake', 28),
(264, 2, 'Cheese Cake', 28),
(265, 2, 'Chocolate Cake', 28),
(266, 2, 'Tiramisu', 28),
(267, 2, 'Churros', 28),
(268, 2, 'Churro Town', 28),

-- Beverages
(269, 2, 'Fountain Drinks', 29),
(270, 2, 'Jarritos', 29),
(271, 2, 'Coffee', 29),
(272, 2, 'Agua Fresca', 29),

-- Extras
(273, 2, 'Side Rice', 30),
(274, 2, 'Side Beans', 30),
(275, 2, 'Side Grilled Veggies', 30),
(276, 2, 'Side Consome', 30),
(277, 2, 'Side Fries', 30),
(278, 2, 'Side Tortillas', 30),
(279, 2, 'Side Queso', 30),
(280, 2, 'Side Guacamole', 30),
(281, 2, 'Side Pico De Gallo', 30)
ON CONFLICT (base_item_id) DO NOTHING;

-- Items (Price variations & Specific Items)
INSERT INTO public.items (item_id, base_item_id, name, price)
OVERRIDING SYSTEM VALUE
VALUES
(200, 200, 'Spinach Dip', 1000),
(201, 201, 'Botana', 1000),
(202, 202, 'Choriqueso & Chips', 1000),
(203, 203, 'Fronteras Trio', 1000),
(204, 204, 'Guacamole & Chips Small', 500), (205, 204, 'Guacamole & Chips Medium', 850), (206, 204, 'Guacamole & Chips Large', 1200),
(207, 205, 'Chips & Salsa Small', 300), (208, 205, 'Chips & Salsa Medium', 550), (209, 205, 'Chips & Salsa Large', 1000),
(210, 206, 'Chips & Queso Small', 550), (211, 206, 'Chips & Queso Large', 1000),
(212, 207, 'Wing Dings & Fries', 1000),
(213, 208, 'Chicken Tenders & Fries', 1000),
(214, 209, 'Easy Morning', 700),
(215, 210, 'Egg Quesadilla', 700),
(216, 211, 'Chorizo Egg Tacos', 700),
(217, 212, 'Chorizo Egg Burrito', 700),
(218, 213, 'Chilaquiles', 1200),
(219, 214, 'Hashbrown Burrito', 700),
(220, 215, 'Chicken Quesadilla', 1100),
(221, 216, 'BBQ Chicken Quesadilla', 1100),
(222, 217, 'Cheese Quesadilla', 700),
(223, 218, 'California Quesadilla', 1100),
(224, 219, 'Carne Asada Quesadilla', 1200),
(225, 220, 'Shrimp Quesadilla', 1300),
(226, 221, 'Tinga Burrito', 1250),
(227, 222, 'Baja Burrito', 1200),
(228, 223, 'Veggie Burrito', 1100),
(229, 224, 'Traditional Burrito', 1200),
(230, 225, 'Beef and Cheese Burrito', 1200),
(231, 226, 'Wet Burrito', 1300),
(232, 227, 'Burrito Supreme', 1400),
(233, 228, 'Bean Burrito', 800),
(234, 229, 'Crunch Wrap', 700),
(235, 230, 'Nacho Supreme', 1300),
(236, 231, 'Asada Fries', 1300),
(237, 232, 'Sizzling Fajitas', 1500),
(238, 233, 'Mixed Sizzling Fajitas', 1800),
(239, 234, 'Birria Tacos Combo', 1400),
(240, 235, 'Shrimp Tacos Combo', 1400),
(241, 236, 'Fish Tacos Combo', 1400),
(242, 237, 'Enchilada Dinner', 1400),
(243, 238, 'Taco Dinner', 1400),
(244, 239, 'Asada Dinner', 1400),
(245, 240, 'Fronteras Dinner', 1600),
(246, 241, 'Chimichanga Dinner', 1500),
(247, 242, 'Taco Bowl', 1200),
(248, 243, 'Birria Ramen Noodles', 1200),
(249, 244, 'Shrimp Tostada (1)', 500), (250, 244, 'Shrimp Tostada (2)', 900),
(251, 245, 'Tinga Tostada (1)', 450), (252, 245, 'Tinga Tostada (2)', 800),
(253, 246, 'Quesabirria', 1600),
(254, 247, 'Original Burger', 1000),
(255, 248, 'Double Cheeseburger', 1000),
(256, 249, 'Jalapeno Burger', 1000),
(257, 250, 'BBQ Burger', 1000),
(258, 251, 'Mushroom Burger', 1000),
(259, 252, 'Taco Salad', 1200),
(260, 253, 'Caesar Salad', 1000),
(261, 254, 'Greek Salad', 1000),
(262, 255, 'Grilled Chicken Salad', 1200),

-- Tacos Items
(263, 256, 'Carnitas Taco', 300),
(264, 257, 'Ground Beef Taco', 300),
(265, 258, 'Grilled Chicken Taco', 300),
(266, 259, 'Carne Asada Taco', 300),
(267, 260, 'Suadero Taco', 300),
(268, 261, 'Al Pastor Taco', 300),
(269, 262, 'Chorizo Taco', 300),

-- Dessert & Extras
(270, 263, 'Tres Leches Cake', 700),
(271, 264, 'Cheese Cake', 700),
(272, 265, 'Chocolate Cake', 500),
(273, 266, 'Tiramisu', 600),
(274, 267, 'Churros (each)', 250),
(275, 268, 'Churro Town', 700),
(276, 269, 'Fountain Drinks', 275),
(277, 270, 'Jarritos', 300),
(278, 271, 'Coffee', 200),
(279, 272, 'Agua Fresca Small', 350), (280, 272, 'Agua Fresca Large', 500),
(281, 273, 'Side Rice', 300),
(282, 274, 'Side Beans', 300),
(283, 275, 'Side Grilled Veggies', 375),
(284, 276, 'Side Consome', 350),
(285, 277, 'Side Fries', 400),
(286, 278, 'Side Tortillas', 150),
(287, 279, 'Side Queso', 400),
(288, 280, 'Side Guacamole', 300),
(289, 281, 'Side Pico De Gallo', 200)
ON CONFLICT (item_id) DO NOTHING;

-- 6. Item Rules & Rule Components
-- IDs 200+
INSERT INTO public.item_rules (rule_id, category_id, item_id, group_name, min_selection, max_selection, included_quantity)
OVERRIDING SYSTEM VALUE
VALUES
-- Breakfast Add Meat (Applied to category 21)
(200, 21, NULL, 'Add Meat', 0, 5, 0),
-- Quesadilla Upgrade (Applied to category 22)
(201, 22, NULL, 'Dinner Upgrade', 0, 1, 0),
-- Burrito Upgrade (Applied to category 23)
(202, 23, NULL, 'Dinner Upgrade', 0, 1, 0),
-- Salad Add Chicken (Applied to category 26)
(203, 26, NULL, 'Add Protein', 0, 1, 0),
-- Dessert Add Ice Cream (Applied to category 28)
(204, 28, NULL, 'Add Ice Cream', 0, 1, 0),

-- Taco Shell Selection (Applied to specific items: 263-269)
(205, NULL, 263, 'Select Taco Shell', 1, 1, 1), -- Carnitas
(206, NULL, 264, 'Select Taco Shell', 1, 1, 1), -- Ground Beef
(207, NULL, 265, 'Select Taco Shell', 1, 1, 1), -- Chicken
(208, NULL, 266, 'Select Taco Shell', 1, 1, 1), -- Asada
(209, NULL, 267, 'Select Taco Shell', 1, 1, 1), -- Suadero
(210, NULL, 268, 'Select Taco Shell', 1, 1, 1), -- Al Pastor
(211, NULL, 269, 'Select Taco Shell', 1, 1, 1)  -- Chorizo
ON CONFLICT (rule_id) DO NOTHING;

-- Map Rules to Components (Upcharges)
INSERT INTO public.rule_components (rule_id, component_id, upcharge_price)
VALUES
-- Breakfast Add Meat
(200, 200, 200), -- Chicken
(200, 201, 200), -- Steak
(200, 204, 200), -- Chorizo
(200, 208, 200), -- Bacon

-- Salad Add Protein
(203, 200, 200), -- Chicken $2

-- Dessert Add Ice Cream
(204, 235, 200), -- Ice Cream $2

-- Dinner Upgrade
(201, 250, 300), -- Quesadilla Dinner Upgrade
(202, 250, 300), -- Burrito Dinner Upgrade

-- Taco Shell Options
-- Corn (0), Flour (+50c), Hard (+75c)
(205, 230, 0), (205, 229, 50), (205, 231, 75),
(206, 230, 0), (206, 229, 50), (206, 231, 75),
(207, 230, 0), (207, 229, 50), (207, 231, 75),
(208, 230, 0), (208, 229, 50), (208, 231, 75),
(209, 230, 0), (209, 229, 50), (209, 231, 75),
(210, 230, 0), (210, 229, 50), (210, 231, 75),
(211, 230, 0), (211, 229, 50), (211, 231, 75);

-- 7. Reset Sequences
SELECT setval(pg_get_serial_sequence('public.franchises', 'franchise_id'), (SELECT MAX(franchise_id) FROM public.franchises));
SELECT setval(pg_get_serial_sequence('public.locations', 'location_id'), (SELECT MAX(location_id) FROM public.locations));
SELECT setval(pg_get_serial_sequence('public.categories', 'category_id'), (SELECT MAX(category_id) FROM public.categories));
SELECT setval(pg_get_serial_sequence('public.components', 'id'), (SELECT MAX(id) FROM public.components));
SELECT setval(pg_get_serial_sequence('public.base_items', 'base_item_id'), (SELECT MAX(base_item_id) FROM public.base_items));
SELECT setval(pg_get_serial_sequence('public.items', 'item_id'), (SELECT MAX(item_id) FROM public.items));
SELECT setval(pg_get_serial_sequence('public.item_rules', 'rule_id'), (SELECT MAX(rule_id) FROM public.item_rules));

COMMIT;
