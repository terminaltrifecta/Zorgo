-- Frontera Grill: Add Toppings Rules Fix
-- This script creates per-item "Add Toppings" rules (the correct way)
-- Run AFTER fronteragrill_data.sql and fronteragrill_components_update.sql

BEGIN;

-- Clean up any existing rules from previous runs
DELETE FROM public.rule_components WHERE rule_id >= 300;
DELETE FROM public.item_rules WHERE rule_id >= 300;

-- ============================================================
-- CREATE "ADD TOPPINGS" RULES FOR INDIVIDUAL ITEMS
-- Using CORRECT item_ids from fronteragrill_data.sql
-- ============================================================

INSERT INTO public.item_rules (rule_id, item_id, group_name, min_selection, max_selection, included_quantity)
OVERRIDING SYSTEM VALUE
VALUES
-- Tacos (items 263-269) - Add Toppings
(300, 263, 'Add Toppings', 0, 10, 0),  -- Carnitas Taco
(301, 264, 'Add Toppings', 0, 10, 0),  -- Ground Beef Taco
(302, 265, 'Add Toppings', 0, 10, 0),  -- Grilled Chicken Taco
(303, 266, 'Add Toppings', 0, 10, 0),  -- Carne Asada Taco
(304, 267, 'Add Toppings', 0, 10, 0),  -- Suadero Taco
(305, 268, 'Add Toppings', 0, 10, 0),  -- Al Pastor Taco
(306, 269, 'Add Toppings', 0, 10, 0),  -- Chorizo Taco

-- Quesadillas (items 220-225) - Add Toppings
(310, 220, 'Add Toppings', 0, 8, 0),  -- Chicken Quesadilla
(311, 221, 'Add Toppings', 0, 8, 0),  -- BBQ Chicken Quesadilla
(312, 222, 'Add Toppings', 0, 8, 0),  -- Cheese Quesadilla
(313, 223, 'Add Toppings', 0, 8, 0),  -- California Quesadilla
(314, 224, 'Add Toppings', 0, 8, 0),  -- Carne Asada Quesadilla
(315, 225, 'Add Toppings', 0, 8, 0),  -- Shrimp Quesadilla

-- Burritos (items 226-233) - Add Toppings
(320, 226, 'Add Toppings', 0, 10, 0),  -- Tinga Burrito
(321, 227, 'Add Toppings', 0, 10, 0),  -- Baja Burrito
(322, 228, 'Add Toppings', 0, 10, 0),  -- Veggie Burrito
(323, 229, 'Add Toppings', 0, 10, 0),  -- Traditional Burrito
(324, 230, 'Add Toppings', 0, 10, 0),  -- Beef and Cheese Burrito
(325, 231, 'Add Toppings', 0, 10, 0),  -- Wet Burrito
(326, 232, 'Add Toppings', 0, 10, 0),  -- Burrito Supreme
(327, 233, 'Add Toppings', 0, 10, 0),  -- Bean Burrito

-- Especialidades (items 234-248) - Add Toppings
(330, 234, 'Add Toppings', 0, 8, 0),  -- Crunch Wrap
(331, 235, 'Add Toppings', 0, 8, 0),  -- Nacho Supreme
(332, 236, 'Add Toppings', 0, 8, 0),  -- Asada Fries
(333, 237, 'Add Toppings', 0, 8, 0),  -- Sizzling Fajitas
(334, 238, 'Add Toppings', 0, 8, 0),  -- Mixed Sizzling Fajitas
(335, 239, 'Add Toppings', 0, 8, 0),  -- Birria Tacos Combo
(336, 240, 'Add Toppings', 0, 8, 0),  -- Shrimp Tacos Combo
(337, 241, 'Add Toppings', 0, 8, 0),  -- Fish Tacos Combo
(338, 242, 'Add Toppings', 0, 8, 0),  -- Enchilada Dinner
(339, 243, 'Add Toppings', 0, 8, 0),  -- Taco Dinner
(340, 244, 'Add Toppings', 0, 8, 0),  -- Asada Dinner
(341, 245, 'Add Toppings', 0, 8, 0),  -- Fronteras Dinner
(342, 246, 'Add Toppings', 0, 8, 0),  -- Chimichanga Dinner
(343, 247, 'Add Toppings', 0, 8, 0),  -- Taco Bowl
(344, 248, 'Add Toppings', 0, 8, 0),  -- Birria Ramen Noodles

-- Tostadas (items 249-252) - Add Toppings
(345, 249, 'Add Toppings', 0, 6, 0),  -- Shrimp Tostada (1)
(346, 250, 'Add Toppings', 0, 6, 0),  -- Shrimp Tostada (2)
(347, 251, 'Add Toppings', 0, 6, 0),  -- Tinga Tostada (1)
(348, 252, 'Add Toppings', 0, 6, 0),  -- Tinga Tostada (2)

-- Quesabirria (item 253)
(349, 253, 'Add Toppings', 0, 8, 0),  -- Quesabirria

-- Burgers (items 254-258) - Add Toppings
(350, 254, 'Add Toppings', 0, 6, 0),  -- Original Burger
(351, 255, 'Add Toppings', 0, 6, 0),  -- Double Cheeseburger
(352, 256, 'Add Toppings', 0, 6, 0),  -- Jalapeno Burger
(353, 257, 'Add Toppings', 0, 6, 0),  -- BBQ Burger
(354, 258, 'Add Toppings', 0, 6, 0),  -- Mushroom Burger

-- Salads (items 259-262) - Add Toppings
(360, 259, 'Add Toppings', 0, 6, 0),  -- Taco Salad
(361, 260, 'Add Toppings', 0, 6, 0),  -- Caesar Salad
(362, 261, 'Add Toppings', 0, 6, 0),  -- Greek Salad
(363, 262, 'Add Toppings', 0, 6, 0),  -- Grilled Chicken Salad

-- Breakfast items (items 214-219) - Add Toppings
(370, 214, 'Add Toppings', 0, 6, 0),  -- Easy Morning
(371, 215, 'Add Toppings', 0, 6, 0),  -- Egg Quesadilla
(372, 216, 'Add Toppings', 0, 6, 0),  -- Chorizo Egg Tacos
(373, 217, 'Add Toppings', 0, 6, 0),  -- Chorizo Egg Burrito
(374, 218, 'Add Toppings', 0, 6, 0),  -- Chilaquiles
(375, 219, 'Add Toppings', 0, 6, 0)   -- Hashbrown Burrito
ON CONFLICT (rule_id) DO NOTHING;

-- ============================================================
-- RULE_COMPONENTS: Link toppings to "Add Toppings" rules
-- ============================================================

INSERT INTO public.rule_components (rule_id, component_id, upcharge_price) VALUES
-- TACO TOPPINGS (Rules 300-306)
-- Tacos only come with meat, onions, cilantro - so these are common adds
(300, 217, 50),   -- Cheese $0.50
(300, 218, 50),   -- Sour Cream $0.50
(300, 219, 100),  -- Guacamole $1.00
(300, 221, 25),   -- Lettuce $0.25
(300, 222, 25),   -- Tomatoes $0.25
(300, 224, 25),   -- Jalapenos $0.25
(300, 220, 50),   -- Pico de Gallo $0.50
(300, 261, 50),   -- Queso Fresco $0.50

(301, 217, 50), (301, 218, 50), (301, 219, 100), (301, 221, 25), (301, 222, 25), (301, 224, 25), (301, 220, 50), (301, 261, 50),
(302, 217, 50), (302, 218, 50), (302, 219, 100), (302, 221, 25), (302, 222, 25), (302, 224, 25), (302, 220, 50), (302, 261, 50),
(303, 217, 50), (303, 218, 50), (303, 219, 100), (303, 221, 25), (303, 222, 25), (303, 224, 25), (303, 220, 50), (303, 261, 50),
(304, 217, 50), (304, 218, 50), (304, 219, 100), (304, 221, 25), (304, 222, 25), (304, 224, 25), (304, 220, 50), (304, 261, 50),
(305, 217, 50), (305, 218, 50), (305, 219, 100), (305, 221, 25), (305, 222, 25), (305, 224, 25), (305, 220, 50), (305, 261, 50),
(306, 217, 50), (306, 218, 50), (306, 219, 100), (306, 221, 25), (306, 222, 25), (306, 224, 25), (306, 220, 50), (306, 261, 50),

-- QUESADILLA TOPPINGS (Rules 310-315)
(310, 218, 50), (310, 219, 100), (310, 224, 25), (310, 220, 50),
(311, 218, 50), (311, 219, 100), (311, 224, 25), (311, 220, 50),
(312, 218, 50), (312, 219, 100), (312, 224, 25), (312, 220, 50), (312, 200, 200), (312, 201, 250),  -- Cheese quesadilla can add protein
(313, 218, 50), (313, 219, 100), (313, 224, 25), (313, 220, 50),
(314, 218, 50), (314, 219, 100), (314, 224, 25), (314, 220, 50),
(315, 218, 50), (315, 219, 100), (315, 224, 25), (315, 220, 50),

-- BURRITO TOPPINGS (Rules 320-327)
(320, 217, 50), (320, 218, 50), (320, 219, 100), (320, 220, 50), (320, 224, 25), (320, 225, 100),
(321, 217, 50), (321, 218, 50), (321, 219, 100), (321, 220, 50), (321, 224, 25), (321, 225, 100),
(322, 217, 50), (322, 218, 50), (322, 219, 100), (322, 220, 50), (322, 224, 25), (322, 225, 100), (322, 200, 200),  -- Veggie can add protein
(323, 217, 50), (323, 218, 50), (323, 219, 100), (323, 220, 50), (323, 224, 25), (323, 225, 100),
(324, 217, 50), (324, 218, 50), (324, 219, 100), (324, 220, 50), (324, 224, 25), (324, 225, 100),
(325, 217, 50), (325, 218, 50), (325, 219, 100), (325, 220, 50), (325, 224, 25), (325, 225, 100),
(326, 217, 50), (326, 218, 50), (326, 219, 100), (326, 220, 50), (326, 224, 25), (326, 225, 100),
(327, 217, 50), (327, 218, 50), (327, 219, 100), (327, 220, 50), (327, 224, 25), (327, 225, 100), (327, 200, 200),  -- Bean burrito can add protein

-- ESPECIALIDADES TOPPINGS (Rules 330-344)
-- Crunch Wrap, Nachos, Asada Fries
(330, 218, 50), (330, 219, 100), (330, 224, 25), (330, 220, 50),
(331, 218, 50), (331, 219, 100), (331, 224, 25), (331, 220, 50),
(332, 218, 50), (332, 219, 100), (332, 224, 25), (332, 220, 50),
-- Fajitas
(333, 218, 50), (333, 219, 100), (333, 224, 25), (333, 220, 50), (333, 217, 50),
(334, 218, 50), (334, 219, 100), (334, 224, 25), (334, 220, 50), (334, 217, 50),
-- Taco Combos
(335, 218, 50), (335, 219, 100), (335, 224, 25), (335, 220, 50), (335, 217, 50),
(336, 218, 50), (336, 219, 100), (336, 224, 25), (336, 220, 50), (336, 217, 50),
(337, 218, 50), (337, 219, 100), (337, 224, 25), (337, 220, 50), (337, 217, 50),
-- Dinners
(338, 218, 50), (338, 219, 100), (338, 224, 25),
(339, 218, 50), (339, 219, 100), (339, 224, 25), (339, 217, 50),
(340, 218, 50), (340, 219, 100), (340, 224, 25), (340, 217, 50),
(341, 218, 50), (341, 219, 100), (341, 224, 25), (341, 217, 50),
(342, 218, 50), (342, 219, 100), (342, 224, 25), (342, 217, 50),
-- Taco Bowl
(343, 218, 50), (343, 219, 100), (343, 224, 25), (343, 220, 50), (343, 217, 50),
-- Birria Ramen
(344, 224, 25), (344, 260, 25),  -- Jalapenos, Cilantro

-- TOSTADA TOPPINGS (Rules 345-348)
(345, 218, 50), (345, 219, 100), (345, 224, 25), (345, 220, 50), (345, 217, 50),
(346, 218, 50), (346, 219, 100), (346, 224, 25), (346, 220, 50), (346, 217, 50),
(347, 218, 50), (347, 219, 100), (347, 224, 25), (347, 220, 50), (347, 217, 50),
(348, 218, 50), (348, 219, 100), (348, 224, 25), (348, 220, 50), (348, 217, 50),

-- QUESABIRRIA TOPPINGS (Rule 349)
(349, 218, 50), (349, 219, 100), (349, 224, 25), (349, 260, 25),

-- BURGER TOPPINGS (Rules 350-354)
(350, 208, 100), (350, 217, 50), (350, 228, 75), (350, 224, 25), (350, 227, 100),  -- Bacon, Cheese, Mushrooms, Jalapenos, Avocado
(351, 208, 100), (351, 228, 75), (351, 224, 25), (351, 227, 100),  -- Already has cheese
(352, 208, 100), (352, 217, 50), (352, 228, 75), (352, 227, 100),  -- Already has jalapenos
(353, 208, 100), (353, 217, 50), (353, 228, 75), (353, 224, 25), (353, 227, 100),
(354, 208, 100), (354, 217, 50), (354, 224, 25), (354, 227, 100),  -- Already has mushrooms

-- SALAD TOPPINGS (Rules 360-363)
(360, 227, 100), (360, 217, 50), (360, 219, 100), (360, 218, 50),  -- Taco Salad
(361, 227, 100), (361, 200, 200),  -- Caesar - Avocado, Add Chicken
(362, 200, 200), (362, 201, 250),  -- Greek - Add Chicken, Add Steak
(363, 227, 100), (363, 219, 100), (363, 218, 50),  -- Grilled Chicken Salad

-- BREAKFAST TOPPINGS (Rules 370-375)
(370, 217, 50), (370, 218, 50), (370, 219, 100), (370, 208, 100), (370, 204, 150),
(371, 217, 50), (371, 218, 50), (371, 219, 100), (371, 208, 100), (371, 204, 150),
(372, 217, 50), (372, 218, 50), (372, 219, 100), (372, 208, 100),
(373, 217, 50), (373, 218, 50), (373, 219, 100), (373, 208, 100), (373, 204, 150),
(374, 217, 50), (374, 218, 50), (374, 219, 100), (374, 208, 100), (374, 204, 150),
(375, 217, 50), (375, 218, 50), (375, 219, 100), (375, 208, 100), (375, 204, 150);

-- ============================================================
-- Reset sequence for item_rules
-- ============================================================
SELECT setval(pg_get_serial_sequence('public.item_rules', 'rule_id'), (SELECT MAX(rule_id) FROM public.item_rules));

COMMIT;
