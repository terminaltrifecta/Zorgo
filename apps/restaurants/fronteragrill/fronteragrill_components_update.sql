-- Frontera Grill Component Compositions & Add Toppings Rules
-- This script adds item_components mappings and "Add Toppings" rules.
-- Run AFTER fronteragrill_data.sql

BEGIN;

-- ============================================================
-- PART 1A: ADD BASE COMPONENTS (IDs 211-228, 232-234)
-- These were missing from the original fronteragrill_data.sql
-- ============================================================

INSERT INTO public.components (id, franchise_id, name, component_type_id, serving_weight, in_container)
OVERRIDING SYSTEM VALUE
VALUES
-- Sides/Fillings (211-216, 240)
(211, 2, 'Beans', 5, 80, true),
(212, 2, 'Black Beans', 5, 80, true),
(213, 2, 'Fries', 5, 150, true),
(214, 2, 'Hashbrowns', 5, 100, true),
(215, 2, 'Grilled Veggies', 2, 80, true),
(216, 2, 'Consome', 3, 120, true),
(240, 2, 'Rice', 5, 120, true),

-- Toppings/Condiments (217-228)
(217, 2, 'Cheese', 4, 30, true),
(218, 2, 'Sour Cream', 4, 30, true),
(219, 2, 'Guacamole', 3, 60, true),
(220, 2, 'Pico de Gallo', 3, 40, true),
(221, 2, 'Lettuce', 2, 20, true),
(222, 2, 'Tomatoes', 2, 25, true),
(223, 2, 'Onions', 2, 15, true),
(224, 2, 'Jalapenos', 2, 10, true),
(225, 2, 'Queso Sauce', 4, 60, true),
(226, 2, 'Salsa', 3, 30, true),
(227, 2, 'Avocado', 2, 40, true),
(228, 2, 'Mushrooms', 2, 30, true),

-- Bases (232-234)
(232, 2, 'Chips', 5, 80, false),
(233, 2, 'Bun', 5, 60, false),
(234, 2, 'Pita Bread', 5, 50, false)
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- PART 1B: ADD ADDITIONAL COMPONENTS (IDs 260+)
-- ============================================================

INSERT INTO public.components (id, franchise_id, name, component_type_id, serving_weight, in_container)
OVERRIDING SYSTEM VALUE
VALUES
-- Vegetables/Garnishes
(260, 2, 'Cilantro', 7, 5, true),
(261, 2, 'Queso Fresco', 4, 25, true),
(262, 2, 'Spinach', 2, 30, true),
(263, 2, 'Artichokes', 2, 40, true),
(264, 2, 'Coleslaw', 2, 30, true),
(265, 2, 'Romaine Lettuce', 2, 25, true),
(266, 2, 'Feta Cheese', 4, 25, true),
(267, 2, 'Olives', 2, 15, true),
(268, 2, 'Beets', 2, 20, true),
(269, 2, 'Cucumber', 2, 20, true),
(270, 2, 'Pepperoncini', 2, 10, true),
(271, 2, 'Parmesan Cheese', 4, 15, true),
(272, 2, 'Croutons', 5, 20, false),
(273, 2, 'Boiled Egg', 1, 50, true),
(274, 2, 'Bacon Bits', 1, 20, true),

-- Sauces/Dressings
(275, 2, 'Spicy Ranch', 3, 30, true),
(276, 2, 'BBQ Sauce', 3, 20, true),
(277, 2, 'Thousand Island', 3, 30, true),
(278, 2, 'Greek Dressing', 3, 30, true),
(279, 2, 'Caesar Dressing', 3, 30, true),
(280, 2, 'Ranch Dressing', 3, 30, true),
(281, 2, 'Chipotle Sauce', 3, 25, true),
(282, 2, 'Green Tomatillo Sauce', 3, 40, true),
(283, 2, 'Salsa Roja', 3, 30, true),

-- Proteins
(284, 2, 'Beef Patty', 1, 150, true),
(285, 2, 'Turkey Sausage', 1, 60, true),
(286, 2, 'Cod Fish', 1, 100, true),
(287, 2, 'Birria Meat', 1, 100, true),

-- Bases/Misc
(288, 2, 'Toast', 5, 40, false),
(289, 2, 'Tostada Shell', 6, 20, false),
(290, 2, 'Ramen Noodles', 5, 150, true),
(291, 2, 'Enchilada Wrap', 6, 50, false),
(292, 2, 'Fried Flour Shell', 6, 80, false),
(293, 2, 'Pita Chips', 5, 60, false),
(294, 2, 'Pickles', 2, 15, true),
(295, 2, 'American Cheese', 4, 20, true)
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- PART 2: ITEM_COMPONENTS MAPPINGS
-- ============================================================
-- Format: (item_id, component_id, servings_per_item)
-- Reference: Frontera component IDs 200-295

-- Clear any existing item_components for Frontera items (200+)
DELETE FROM public.item_components WHERE item_id >= 200;

INSERT INTO public.item_components (item_id, component_id, servings_per_item) VALUES

-- ========== APPETIZERS ==========

-- 200: Spinach Dip ($10) - Blend of spinach, artichokes and cheeses served warm with pita chips
(200, 262, 1),   -- Spinach
(200, 263, 1),   -- Artichokes
(200, 217, 1),   -- Cheese
(200, 293, 1),   -- Pita Chips

-- 201: Botana ($10) - Homemade chips topped with beans, shredded cheese, lettuce, tomatoes, onions, avocado, queso fresco & sour cream
(201, 232, 1),   -- Chips
(201, 211, 1),   -- Beans
(201, 217, 1),   -- Cheese
(201, 221, 1),   -- Lettuce
(201, 222, 1),   -- Tomatoes
(201, 223, 1),   -- Onions
(201, 227, 1),   -- Avocado
(201, 261, 1),   -- Queso Fresco
(201, 218, 1),   -- Sour Cream

-- 202: Choriqueso & Chips ($10) - Refried beans, with queso sauce, chorizo and chips
(202, 211, 1),   -- Beans
(202, 225, 1),   -- Queso Sauce
(202, 204, 1),   -- Chorizo
(202, 232, 1),   -- Chips

-- 203: Fronteras Trio ($10) - Guacamole, queso and salsa with chips
(203, 219, 1),   -- Guacamole
(203, 225, 1),   -- Queso Sauce
(203, 226, 1),   -- Salsa
(203, 232, 1),   -- Chips

-- 204-206: Guacamole & Chips (Small/Medium/Large)
(204, 219, 0.5), (204, 232, 0.5),   -- Small
(205, 219, 1),   (205, 232, 1),     -- Medium
(206, 219, 1.5), (206, 232, 1.5),   -- Large

-- 207-209: Chips & Salsa (Small/Medium/Large)
(207, 226, 0.5), (207, 232, 0.5),   -- Small
(208, 226, 1),   (208, 232, 1),     -- Medium
(209, 226, 1.5), (209, 232, 1.5),   -- Large

-- 210-211: Chips & Queso (Small/Large)
(210, 225, 0.5), (210, 232, 0.5),   -- Small
(211, 225, 1),   (211, 232, 1),     -- Large

-- 212: Wing Dings & Fries ($10)
(212, 200, 1),   -- Chicken (wings)
(212, 213, 1),   -- Fries

-- 213: Chicken Tenders & Fries ($10)
(213, 200, 1),   -- Chicken
(213, 213, 1),   -- Fries

-- ========== BREAKFAST ==========

-- 214: Easy Morning ($7) - 3 eggs, hashbrowns, 4 turkey sausage links, toast
(214, 209, 3),   -- Eggs (3)
(214, 214, 1),   -- Hashbrowns
(214, 285, 4),   -- Turkey Sausage (4 links)
(214, 288, 1),   -- Toast

-- 215: Egg Quesadilla ($7) - Egg, cheese and pico de gallo in flour tortilla
(215, 209, 1),   -- Eggs
(215, 217, 1),   -- Cheese
(215, 220, 1),   -- Pico de Gallo
(215, 229, 1),   -- Flour Tortilla

-- 216: Chorizo Egg Tacos ($7) - Two corn tacos with chorizo, egg, refried beans, queso fresco, cilantro
(216, 230, 2),   -- Corn Tortilla (2)
(216, 204, 1),   -- Chorizo
(216, 209, 1),   -- Eggs
(216, 211, 1),   -- Beans
(216, 261, 1),   -- Queso Fresco
(216, 260, 1),   -- Cilantro

-- 217: Chorizo Egg Burrito ($7) - 3 eggs, chorizo, cheese, tomatoes, cilantro in flour tortilla
(217, 229, 1),   -- Flour Tortilla
(217, 209, 3),   -- Eggs (3)
(217, 204, 1),   -- Chorizo
(217, 217, 1),   -- Cheese
(217, 222, 1),   -- Tomatoes
(217, 260, 1),   -- Cilantro

-- 218: Chilaquiles ($12) - Tortilla chips smothered in salsa topped with cheese, avocado, sour cream
(218, 232, 1),   -- Chips
(218, 226, 1),   -- Salsa
(218, 217, 1),   -- Cheese
(218, 227, 1),   -- Avocado
(218, 218, 1),   -- Sour Cream

-- 219: Hashbrown Burrito ($7) - 3 eggs, shredded cheese, bacon, hashbrowns in flour tortilla
(219, 229, 1),   -- Flour Tortilla
(219, 209, 3),   -- Eggs (3)
(219, 217, 1),   -- Cheese
(219, 208, 1),   -- Bacon
(219, 214, 1),   -- Hashbrowns

-- ========== QUESADILLAS ==========

-- 220: Chicken Quesadilla ($11) - Flour tortilla with chicken, cheese, grilled peppers and onions
(220, 229, 2),   -- Flour Tortilla (folded = 2)
(220, 200, 1),   -- Chicken
(220, 217, 1),   -- Cheese
(220, 215, 1),   -- Grilled Veggies (peppers/onions)

-- 221: BBQ Chicken Quesadilla ($11) - Flour tortilla with chicken, BBQ sauce, cheese, grilled peppers and onions
(221, 229, 2),   -- Flour Tortilla
(221, 200, 1),   -- Chicken
(221, 276, 1),   -- BBQ Sauce
(221, 217, 1),   -- Cheese
(221, 215, 1),   -- Grilled Veggies

-- 222: Cheese Quesadilla ($7)
(222, 229, 2),   -- Flour Tortilla
(222, 217, 1.5), -- Cheese

-- 223: California Quesadilla ($11) - Chicken, cheese, guacamole, lettuce, bacon, spicy ranch
(223, 229, 2),   -- Flour Tortilla
(223, 200, 1),   -- Chicken
(223, 217, 1),   -- Cheese
(223, 219, 1),   -- Guacamole
(223, 221, 1),   -- Lettuce
(223, 208, 1),   -- Bacon
(223, 275, 1),   -- Spicy Ranch

-- 224: Carne Asada Quesadilla ($12) - Steak, cheese, grilled peppers and onions
(224, 229, 2),   -- Flour Tortilla
(224, 201, 1),   -- Steak
(224, 217, 1),   -- Cheese
(224, 215, 1),   -- Grilled Veggies

-- 225: Shrimp Quesadilla ($13) - Grilled shrimp, cheese, grilled peppers and onions
(225, 229, 2),   -- Flour Tortilla
(225, 205, 1),   -- Shrimp
(225, 217, 1),   -- Cheese
(225, 215, 1),   -- Grilled Veggies

-- ========== BURRITOS ==========

-- 226: Tinga Burrito ($12.50) - Rice, shredded chicken in chipotle sauce, sour cream, queso fresco
(226, 229, 1),   -- Flour Tortilla
(226, 240, 1),   -- Rice
(226, 200, 1),   -- Chicken
(226, 281, 1),   -- Chipotle Sauce
(226, 218, 1),   -- Sour Cream
(226, 261, 1),   -- Queso Fresco

-- 227: Baja Burrito ($12) - Rice, black beans, chorizo, grilled chicken, sour cream, cheese
(227, 229, 1),   -- Flour Tortilla
(227, 240, 1),   -- Rice
(227, 212, 1),   -- Black Beans
(227, 204, 1),   -- Chorizo
(227, 200, 1),   -- Chicken
(227, 218, 1),   -- Sour Cream
(227, 217, 1),   -- Cheese

-- 228: Veggie Burrito ($11) - Rice, refried beans, grilled peppers, onions and tomatoes
(228, 229, 1),   -- Flour Tortilla
(228, 240, 1),   -- Rice
(228, 211, 1),   -- Beans
(228, 215, 1),   -- Grilled Veggies
(228, 222, 1),   -- Tomatoes

-- 229: Traditional Burrito ($12) - Rice, refried beans, grilled peppers, onions and choice of meat
(229, 229, 1),   -- Flour Tortilla
(229, 240, 1),   -- Rice
(229, 211, 1),   -- Beans
(229, 215, 1),   -- Grilled Veggies
-- Note: Meat is selected via rule

-- 230: Beef and Cheese Burrito ($12) - Rice, lettuce, ground beef and cheese
(230, 229, 1),   -- Flour Tortilla
(230, 240, 1),   -- Rice
(230, 221, 1),   -- Lettuce
(230, 202, 1),   -- Ground Beef
(230, 217, 1),   -- Cheese

-- 231: Wet Burrito ($13) - Rice, black beans, grilled peppers, onions, meat smothered in queso and salsa roja
(231, 229, 1),   -- Flour Tortilla
(231, 240, 1),   -- Rice
(231, 212, 1),   -- Black Beans
(231, 215, 1),   -- Grilled Veggies
(231, 225, 1),   -- Queso Sauce
(231, 283, 1),   -- Salsa Roja

-- 232: Burrito Supreme ($14) - Rice, black beans, mixed chicken, steak, ground beef, pork in two tortillas
(232, 229, 2),   -- Flour Tortilla (2)
(232, 240, 1),   -- Rice
(232, 212, 1),   -- Black Beans
(232, 200, 0.5), -- Chicken
(232, 201, 0.5), -- Steak
(232, 202, 0.5), -- Ground Beef
(232, 203, 0.5), -- Pork

-- 233: Bean Burrito ($8) - Beans, raw onions and cheese
(233, 229, 1),   -- Flour Tortilla
(233, 211, 1),   -- Beans
(233, 223, 1),   -- Onions
(233, 217, 1),   -- Cheese

-- ========== ESPECIALIDADES ==========

-- 234: Crunch Wrap ($7) - Flour tortilla with ground beef, beans, lettuce, sour cream, cheese, crispy corn tostada
(234, 229, 1),   -- Flour Tortilla
(234, 202, 1),   -- Ground Beef
(234, 211, 1),   -- Beans
(234, 221, 1),   -- Lettuce
(234, 218, 1),   -- Sour Cream
(234, 217, 1),   -- Cheese
(234, 289, 1),   -- Tostada Shell

-- 235: Nacho Supreme ($13) - Corn chips topped with queso, ground beef, shredded cheese, refried beans, pico, guacamole, spicy ranch
(235, 232, 2),   -- Chips (more for nachos)
(235, 225, 1),   -- Queso Sauce
(235, 202, 1),   -- Ground Beef
(235, 217, 1),   -- Cheese
(235, 211, 1),   -- Beans
(235, 220, 1),   -- Pico de Gallo
(235, 219, 1),   -- Guacamole
(235, 275, 1),   -- Spicy Ranch

-- 236: Asada Fries ($13) - Loaded fries topped with queso, steak, shredded cheese, pico, guacamole, spicy ranch
(236, 213, 2),   -- Fries
(236, 225, 1),   -- Queso Sauce
(236, 201, 1),   -- Steak
(236, 217, 1),   -- Cheese
(236, 220, 1),   -- Pico de Gallo
(236, 219, 1),   -- Guacamole
(236, 275, 1),   -- Spicy Ranch

-- 237: Sizzling Fajitas ($15) - Grilled chicken or steak with sautéd onions and peppers, rice, beans, tortillas
(237, 200, 1),   -- Chicken (default, could be steak)
(237, 215, 1),   -- Grilled Veggies
(237, 240, 1),   -- Rice
(237, 211, 1),   -- Beans
(237, 229, 3),   -- Flour Tortillas (side)

-- 238: Mixed Sizzling Fajitas ($18) - Grilled chicken, steak and shrimp with sautéd onions and peppers, rice, beans, tortillas
(238, 200, 1),   -- Chicken
(238, 201, 1),   -- Steak
(238, 205, 1),   -- Shrimp
(238, 215, 1),   -- Grilled Veggies
(238, 240, 1),   -- Rice
(238, 211, 1),   -- Beans
(238, 229, 3),   -- Flour Tortillas (side)

-- 239: Birria Tacos Combo ($14) - Three grilled crispy corn tacos with cheese, shredded steak and consome
(239, 230, 3),   -- Corn Tortilla (3)
(239, 217, 1),   -- Cheese
(239, 287, 3),   -- Birria Meat
(239, 216, 1),   -- Consome

-- 240: Shrimp Tacos Combo ($14) - Three soft corn tacos with coleslaw, pico, grilled shrimp, spicy ranch
(240, 230, 3),   -- Corn Tortilla (3)
(240, 264, 1),   -- Coleslaw
(240, 220, 1),   -- Pico de Gallo
(240, 205, 3),   -- Shrimp
(240, 275, 1),   -- Spicy Ranch

-- 241: Fish Tacos Combo ($14) - Three soft corn tacos with battered cod, coleslaw, pico, spicy ranch
(241, 230, 3),   -- Corn Tortilla (3)
(241, 286, 3),   -- Cod Fish
(241, 264, 1),   -- Coleslaw
(241, 220, 1),   -- Pico de Gallo
(241, 275, 1),   -- Spicy Ranch

-- 242: Enchilada Dinner ($14) - Three enchiladas smothered in green tomatillo sauce, cheese, lettuce, rice, beans
(242, 291, 3),   -- Enchilada Wrap (3)
(242, 282, 1),   -- Green Tomatillo Sauce
(242, 217, 1),   -- Cheese
(242, 221, 1),   -- Lettuce
(242, 240, 1),   -- Rice
(242, 211, 1),   -- Beans

-- 243: Taco Dinner ($14) - 3 tacos with rice and beans
(243, 230, 3),   -- Corn Tortilla (3)
(243, 240, 1),   -- Rice
(243, 211, 1),   -- Beans
-- Meat selected via rule

-- 244: Asada Dinner ($14) - Grilled steak with rice, beans, pico, guacamole, tortillas
(244, 201, 1),   -- Steak
(244, 240, 1),   -- Rice
(244, 211, 1),   -- Beans
(244, 220, 1),   -- Pico de Gallo
(244, 219, 1),   -- Guacamole
(244, 229, 3),   -- Flour Tortillas

-- 245: Fronteras Dinner ($16) - Rice topped with grilled chicken, steak, shrimp, grilled veggies, covered with queso, tortillas
(245, 240, 1),   -- Rice
(245, 200, 1),   -- Chicken
(245, 201, 1),   -- Steak
(245, 205, 1),   -- Shrimp
(245, 215, 1),   -- Grilled Veggies
(245, 225, 1),   -- Queso Sauce
(245, 229, 3),   -- Flour Tortillas

-- 246: Chimichanga Dinner ($15) - Fried burrito with grilled chicken, rice, beans, cheese, fajita veggies, rice and beans on side
(246, 229, 1),   -- Flour Tortilla (fried)
(246, 200, 1),   -- Chicken
(246, 240, 1),   -- Rice (inside)
(246, 211, 1),   -- Beans (inside)
(246, 217, 1),   -- Cheese
(246, 215, 1),   -- Grilled Veggies

-- 247: Taco Bowl ($12) - Rice, black beans, grilled peppers, onions, and choice of meat in a bowl
(247, 240, 1),   -- Rice
(247, 212, 1),   -- Black Beans
(247, 215, 1),   -- Grilled Veggies
-- Meat selected via rule

-- 248: Birria Ramen Noodles ($12) - Ramen noodles boiled in birria broth with birria meat, cilantro, onions
(248, 290, 1),   -- Ramen Noodles
(248, 216, 2),   -- Consome (broth)
(248, 287, 1),   -- Birria Meat
(248, 260, 1),   -- Cilantro
(248, 223, 1),   -- Onions

-- 249-250: Shrimp Tostada (1 or 2) - Crispy corn tostada topped with coleslaw, pico, grilled shrimp, spicy ranch
(249, 289, 1),   -- Tostada Shell
(249, 264, 1),   -- Coleslaw
(249, 220, 1),   -- Pico de Gallo
(249, 205, 1),   -- Shrimp
(249, 275, 1),   -- Spicy Ranch
(250, 289, 2),   -- Tostada Shell (2)
(250, 264, 2),   -- Coleslaw
(250, 220, 2),   -- Pico de Gallo
(250, 205, 2),   -- Shrimp
(250, 275, 2),   -- Spicy Ranch

-- 251-252: Tinga Tostada (1 or 2) - Crispy corn tostada topped with grilled chicken in chipotle sauce, beans, lettuce, sour cream, queso fresco, avocado
(251, 289, 1),   -- Tostada Shell
(251, 200, 1),   -- Chicken
(251, 281, 1),   -- Chipotle Sauce
(251, 211, 1),   -- Beans
(251, 221, 1),   -- Lettuce
(251, 218, 1),   -- Sour Cream
(251, 261, 1),   -- Queso Fresco
(251, 227, 1),   -- Avocado
(252, 289, 2),   -- Tostada Shell (2)
(252, 200, 2),   -- Chicken
(252, 281, 2),   -- Chipotle Sauce
(252, 211, 2),   -- Beans
(252, 221, 2),   -- Lettuce
(252, 218, 2),   -- Sour Cream
(252, 261, 2),   -- Queso Fresco
(252, 227, 2),   -- Avocado

-- 253: Quesabirria ($16) - Quesadilla with shredded steak, cheese, cilantro and onions with consome
(253, 229, 2),   -- Flour Tortilla
(253, 287, 1),   -- Birria Meat
(253, 217, 1),   -- Cheese
(253, 260, 1),   -- Cilantro
(253, 223, 1),   -- Onions
(253, 216, 1),   -- Consome

-- ========== BURGERS (All $10, served with fries) ==========

-- 254: Original Burger - Fresh ground beef patty topped with lettuce, tomatoes, American cheese and onions
(254, 284, 1),   -- Beef Patty
(254, 233, 1),   -- Bun
(254, 221, 1),   -- Lettuce
(254, 222, 1),   -- Tomatoes
(254, 295, 1),   -- American Cheese
(254, 223, 1),   -- Onions
(254, 213, 1),   -- Fries (side)

-- 255: Double Cheeseburger - Two fresh ground beef patties topped with American cheese only
(255, 284, 2),   -- Beef Patty (2)
(255, 233, 1),   -- Bun
(255, 295, 2),   -- American Cheese (2)
(255, 213, 1),   -- Fries (side)

-- 256: Jalapeño Burger - Fresh ground beef patty topped with lettuce, tomatoes, cheese, onion, pickles and jalapeños
(256, 284, 1),   -- Beef Patty
(256, 233, 1),   -- Bun
(256, 221, 1),   -- Lettuce
(256, 222, 1),   -- Tomatoes
(256, 217, 1),   -- Cheese
(256, 223, 1),   -- Onions
(256, 294, 1),   -- Pickles
(256, 224, 1),   -- Jalapenos
(256, 213, 1),   -- Fries (side)

-- 257: BBQ Burger - Fresh ground beef patty topped with lettuce, tomatoes, cheese, onion, peppers and BBQ sauce
(257, 284, 1),   -- Beef Patty
(257, 233, 1),   -- Bun
(257, 221, 1),   -- Lettuce
(257, 222, 1),   -- Tomatoes
(257, 217, 1),   -- Cheese
(257, 223, 1),   -- Onions
(257, 215, 1),   -- Grilled Veggies (peppers)
(257, 276, 1),   -- BBQ Sauce
(257, 213, 1),   -- Fries (side)

-- 258: Mushroom Burger - Fresh ground beef patty topped with lettuce, tomatoes, cheese, onion, mushrooms, pickles and thousand island
(258, 284, 1),   -- Beef Patty
(258, 233, 1),   -- Bun
(258, 221, 1),   -- Lettuce
(258, 222, 1),   -- Tomatoes
(258, 217, 1),   -- Cheese
(258, 223, 1),   -- Onions
(258, 228, 1),   -- Mushrooms
(258, 294, 1),   -- Pickles
(258, 277, 1),   -- Thousand Island
(258, 213, 1),   -- Fries (side)

-- ========== SALADS ==========

-- 259: Taco Salad ($12) - Fried tortilla shell with rice, lettuce, cheese, pico, ground beef, spicy ranch
(259, 292, 1),   -- Fried Flour Shell
(259, 240, 1),   -- Rice
(259, 221, 1),   -- Lettuce
(259, 217, 1),   -- Cheese
(259, 220, 1),   -- Pico de Gallo
(259, 202, 1),   -- Ground Beef
(259, 275, 1),   -- Spicy Ranch

-- 260: Caesar Salad ($10) - Romaine lettuce, crispy pita chips and parmesan cheese tossed in Caesar dressing
(260, 265, 1),   -- Romaine Lettuce
(260, 293, 1),   -- Pita Chips
(260, 271, 1),   -- Parmesan Cheese
(260, 279, 1),   -- Caesar Dressing

-- 261: Greek Salad ($10) - Lettuce, feta cheese, olives, beets, onions, tomato slices, cucumber, pepperoncini, Greek dressing, pita bread
(261, 221, 1),   -- Lettuce
(261, 266, 1),   -- Feta Cheese
(261, 267, 1),   -- Olives
(261, 268, 1),   -- Beets
(261, 223, 1),   -- Onions
(261, 222, 1),   -- Tomatoes
(261, 269, 1),   -- Cucumber
(261, 270, 1),   -- Pepperoncini
(261, 278, 1),   -- Greek Dressing
(261, 234, 1),   -- Pita Bread

-- 262: Grilled Chicken Salad ($12) - Lettuce, cheese, onions, tomato slices, bacon bits, boiled egg with dressing
(262, 221, 1),   -- Lettuce
(262, 217, 1),   -- Cheese
(262, 223, 1),   -- Onions
(262, 222, 1),   -- Tomatoes
(262, 274, 1),   -- Bacon Bits
(262, 273, 1),   -- Boiled Egg
(262, 200, 1),   -- Chicken
(262, 280, 1),   -- Ranch Dressing

-- ========== TACOS (Meat + Cilantro + Onions) ==========

-- 263: Carnitas Taco
(263, 210, 1),   -- Carnitas (Pork)
(263, 260, 0.5), -- Cilantro
(263, 223, 0.5), -- Onions

-- 264: Ground Beef Taco
(264, 202, 1),   -- Ground Beef
(264, 260, 0.5), -- Cilantro
(264, 223, 0.5), -- Onions

-- 265: Grilled Chicken Taco
(265, 200, 1),   -- Chicken
(265, 260, 0.5), -- Cilantro
(265, 223, 0.5), -- Onions

-- 266: Carne Asada Taco
(266, 201, 1),   -- Steak
(266, 260, 0.5), -- Cilantro
(266, 223, 0.5), -- Onions

-- 267: Suadero Taco
(267, 207, 1),   -- Suadero
(267, 260, 0.5), -- Cilantro
(267, 223, 0.5), -- Onions

-- 268: Al Pastor Taco
(268, 206, 1),   -- Pastor
(268, 260, 0.5), -- Cilantro
(268, 223, 0.5), -- Onions

-- 269: Chorizo Taco
(269, 204, 1),   -- Chorizo
(269, 260, 0.5), -- Cilantro
(269, 223, 0.5), -- Onions

-- ========== DESSERTS (No item_components needed - simple items) ==========

-- 270: Tres Leches Cake
-- 271: Cheese Cake
-- 272: Chocolate Cake
-- 273: Tiramisu
-- 274: Churros
-- 275: Churro Town

-- ========== BEVERAGES (No item_components needed) ==========

-- 276-280: Fountain Drinks, Jarritos, Coffee, Agua Fresca (Sm/Lg)

-- ========== SIDES/EXTRAS (Simple items) ==========

-- 281: Side Rice
(281, 240, 1),   -- Rice

-- 282: Side Beans
(282, 211, 1),   -- Beans

-- 283: Side Grilled Veggies
(283, 215, 1),   -- Grilled Veggies

-- 284: Side Consome
(284, 216, 1),   -- Consome

-- 285: Side Fries
(285, 213, 1),   -- Fries

-- 286: Side Tortillas
(286, 229, 3),   -- Flour Tortillas (3)

-- 287: Side Queso
(287, 225, 1),   -- Queso Sauce

-- 288: Side Guacamole
(288, 219, 1),   -- Guacamole

-- 289: Side Pico De Gallo
(289, 220, 1);  -- Pico de Gallo


-- ============================================================
-- PART 3: Reset Sequences (Add Toppings rules are in separate script)
-- ============================================================
-- NOTE: Run fronteragrill_add_toppings_fix.sql AFTER this script
-- to add "Add Toppings" rules for each item.
SELECT setval(pg_get_serial_sequence('public.components', 'id'), (SELECT MAX(id) FROM public.components));
SELECT setval(pg_get_serial_sequence('public.item_rules', 'rule_id'), (SELECT MAX(rule_id) FROM public.item_rules));

COMMIT;

