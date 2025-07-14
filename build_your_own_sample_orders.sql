-- BUILD YOUR OWN SAMPLE ORDERS - 10 Different Combinations
-- This file contains 10 sample orders with various build your own gyro and bowl combinations

-- =============================================================================
-- ORDER 1: Classic Build Your Own Gyro - Traditional Lamb
-- =============================================================================

-- Step 1: Create the order
INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (44, 1, 1, 2, NOW(), NOW() + INTERVAL '25 minutes', 1);

-- Step 2: Add the build your own gyro item
INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 4, 1, 1000, 'Classic lamb gyro');

-- Step 3: Add customizations (order_item_details)
INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 94, 1, 0, true, 0),    -- White Pita
  ((SELECT MAX(order_item_id) FROM staging.order_items), 93, 1, 0, true, 0),    -- Sliced Lamb
  ((SELECT MAX(order_item_id) FROM staging.order_items), 91, 1, 0, true, 0),    -- YCG Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 106, 1, 0, true, 0),   -- Hummus
  ((SELECT MAX(order_item_id) FROM staging.order_items), 95, 1, 0, true, 0),    -- Diced Tomatoes
  ((SELECT MAX(order_item_id) FROM staging.order_items), 96, 1, 0, true, 0),    -- Sliced Onion
  ((SELECT MAX(order_item_id) FROM staging.order_items), 89, 1, 0, true, 0);    -- Greeko de Gallo

-- =============================================================================
-- ORDER 2: Spicy Chicken Gyro on Gluten-Free Pita
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (46, 2, 1, 1, NOW(), NOW() + INTERVAL '30 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 4, 1, 1025, 'Spicy chicken on gluten-free pita');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 101, 1, 0, true, 25),  -- Gluten-Free Pita (+25 cents)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 102, 1, 0, true, 0),   -- Grilled Chicken
  ((SELECT MAX(order_item_id) FROM staging.order_items), 108, 1, 0, true, 0),   -- Spicy Feta
  ((SELECT MAX(order_item_id) FROM staging.order_items), 107, 1, 0, true, 0),   -- Garlic Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 95, 1, 0, true, 0),    -- Diced Tomatoes
  ((SELECT MAX(order_item_id) FROM staging.order_items), 90, 1, 0, true, 0),    -- Marinated Cabbage
  ((SELECT MAX(order_item_id) FROM staging.order_items), 92, 1, 0, true, 0);    -- Marinated Chickpeas

-- =============================================================================
-- ORDER 3: Vegetarian Falafel Gyro
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (47, 3, 1, 4, NOW(), NOW() + INTERVAL '20 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 4, 1, 1000, 'Vegetarian falafel gyro');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 100, 1, 0, true, 0),   -- Wheat Pita
  ((SELECT MAX(order_item_id) FROM staging.order_items), 104, 1, 0, true, 0),   -- Falafel
  ((SELECT MAX(order_item_id) FROM staging.order_items), 106, 1, 0, true, 0),   -- Hummus
  ((SELECT MAX(order_item_id) FROM staging.order_items), 107, 1, 0, true, 0),   -- Garlic Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 95, 1, 0, true, 0),    -- Diced Tomatoes
  ((SELECT MAX(order_item_id) FROM staging.order_items), 92, 1, 0, true, 0),    -- Marinated Chickpeas
  ((SELECT MAX(order_item_id) FROM staging.order_items), 96, 1, 0, true, 0);    -- Sliced Onion

-- =============================================================================
-- ORDER 4: Double Protein Pork & Lamb Gyro
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (48, 1, 1, 3, NOW(), NOW() + INTERVAL '35 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 4, 1, 1000, 'Double protein - pork and lamb');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 94, 1, 0, true, 0),    -- White Pita
  ((SELECT MAX(order_item_id) FROM staging.order_items), 93, 1, 0, true, 0),    -- Sliced Lamb
  ((SELECT MAX(order_item_id) FROM staging.order_items), 103, 1, 0, false, 0),  -- Grilled Pork (2nd protein)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 91, 1, 0, true, 0),    -- YCG Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 108, 1, 0, true, 0),   -- Spicy Feta
  ((SELECT MAX(order_item_id) FROM staging.order_items), 89, 1, 0, true, 0),    -- Greeko de Gallo
  ((SELECT MAX(order_item_id) FROM staging.order_items), 90, 1, 0, true, 0);    -- Marinated Cabbage

-- =============================================================================
-- ORDER 5: Power Grain Bowl with Grilled Chicken
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (49, 2, 1, 2, NOW(), NOW() + INTERVAL '40 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 5, 1, 1600, 'Power grain bowl with chicken');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 110, 1, 0, true, 0),   -- Power Grain Rice Mix
  ((SELECT MAX(order_item_id) FROM staging.order_items), 102, 1, 0, false, 400), -- Grilled Chicken (+$4.00)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 106, 1, 0, true, 0),   -- Hummus
  ((SELECT MAX(order_item_id) FROM staging.order_items), 107, 1, 0, true, 0),   -- Garlic Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 95, 1, 0, true, 0),    -- Diced Tomatoes
  ((SELECT MAX(order_item_id) FROM staging.order_items), 92, 1, 0, true, 0),    -- Marinated Chickpeas
  ((SELECT MAX(order_item_id) FROM staging.order_items), 96, 1, 0, true, 0);    -- Sliced Onion

-- =============================================================================
-- ORDER 6: Lettuce Base Bowl with Lamb
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (50, 3, 1, 4, NOW(), NOW() + INTERVAL '25 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 5, 1, 1600, 'Fresh lettuce bowl with lamb');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 111, 1, 0, true, 0),   -- Lettuce Base
  ((SELECT MAX(order_item_id) FROM staging.order_items), 93, 1, 0, false, 400), -- Sliced Lamb (+$4.00)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 91, 1, 0, true, 0),    -- YCG Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 108, 1, 0, true, 0),   -- Spicy Feta
  ((SELECT MAX(order_item_id) FROM staging.order_items), 95, 1, 0, true, 0),    -- Diced Tomatoes
  ((SELECT MAX(order_item_id) FROM staging.order_items), 89, 1, 0, true, 0),    -- Greeko de Gallo
  ((SELECT MAX(order_item_id) FROM staging.order_items), 90, 1, 0, true, 0);    -- Marinated Cabbage

-- =============================================================================
-- ORDER 7: French Fries Bowl with Falafel
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (51, 1, 1, 1, NOW(), NOW() + INTERVAL '30 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 5, 1, 1600, 'Loaded fries bowl with falafel');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 97, 1, 0, true, 0),    -- French Fries
  ((SELECT MAX(order_item_id) FROM staging.order_items), 104, 1, 0, false, 400), -- Falafel (+$4.00)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 106, 1, 0, true, 0),   -- Hummus
  ((SELECT MAX(order_item_id) FROM staging.order_items), 107, 1, 0, true, 0),   -- Garlic Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 95, 1, 0, true, 0),    -- Diced Tomatoes
  ((SELECT MAX(order_item_id) FROM staging.order_items), 92, 1, 0, true, 0),    -- Marinated Chickpeas
  ((SELECT MAX(order_item_id) FROM staging.order_items), 96, 1, 0, true, 0);    -- Sliced Onion

-- =============================================================================
-- ORDER 8: Rice Pilaf Bowl with Double Protein
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (52, 2, 1, 3, NOW(), NOW() + INTERVAL '35 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 5, 1, 2000, 'Rice bowl with chicken and pork');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 109, 1, 0, true, 0),   -- Rice Pilaf
  ((SELECT MAX(order_item_id) FROM staging.order_items), 102, 1, 0, false, 400), -- Grilled Chicken (+$4.00)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 103, 1, 0, false, 400), -- Grilled Pork (+$4.00)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 91, 1, 0, true, 0),    -- YCG Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 106, 1, 0, true, 0),   -- Hummus
  ((SELECT MAX(order_item_id) FROM staging.order_items), 89, 1, 0, true, 0),    -- Greeko de Gallo
  ((SELECT MAX(order_item_id) FROM staging.order_items), 95, 1, 0, true, 0);    -- Diced Tomatoes

-- =============================================================================
-- ORDER 9: Pita Chips Bowl - Vegetarian
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (53, 3, 1, 2, NOW(), NOW() + INTERVAL '20 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 5, 1, 1200, 'Vegetarian pita chips bowl');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 113, 1, 0, true, 0),   -- Pita Chips
  ((SELECT MAX(order_item_id) FROM staging.order_items), 105, 1, 0, false, 0),  -- No Protein
  ((SELECT MAX(order_item_id) FROM staging.order_items), 106, 1, 0, true, 0),   -- Hummus
  ((SELECT MAX(order_item_id) FROM staging.order_items), 108, 1, 0, true, 0),   -- Spicy Feta
  ((SELECT MAX(order_item_id) FROM staging.order_items), 95, 1, 0, true, 0),    -- Diced Tomatoes
  ((SELECT MAX(order_item_id) FROM staging.order_items), 92, 1, 0, true, 0),    -- Marinated Chickpeas
  ((SELECT MAX(order_item_id) FROM staging.order_items), 90, 1, 0, true, 0);    -- Marinated Cabbage

-- =============================================================================
-- ORDER 10: Cabbage Base Bowl with Triple Protein
-- =============================================================================

INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (54, 1, 1, 4, NOW(), NOW() + INTERVAL '45 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 5, 1, 2400, 'Ultimate protein bowl');

INSERT INTO staging.order_item_details (order_item_id, component_id, quantity_servings, price_per_serving_at_order, is_base_component, upcharge_at_order) 
VALUES 
  ((SELECT MAX(order_item_id) FROM staging.order_items), 112, 1, 0, true, 0),   -- Cabbage Base
  ((SELECT MAX(order_item_id) FROM staging.order_items), 93, 1, 0, false, 400), -- Sliced Lamb (+$4.00)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 102, 1, 0, false, 400), -- Grilled Chicken (+$4.00)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 104, 1, 0, false, 400), -- Falafel (+$4.00)
  ((SELECT MAX(order_item_id) FROM staging.order_items), 91, 1, 0, true, 0),    -- YCG Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 107, 1, 0, true, 0),   -- Garlic Spread
  ((SELECT MAX(order_item_id) FROM staging.order_items), 89, 1, 0, true, 0),    -- Greeko de Gallo
  ((SELECT MAX(order_item_id) FROM staging.order_items), 96, 1, 0, true, 0);    -- Sliced Onion

-- =============================================================================
-- COMPONENT REFERENCE FOR CUSTOMIZATION
-- =============================================================================

/*
BUILD YOUR OWN GYRO COMPONENTS:
Pita Selection:
- 94: White Pita (included)
- 100: Wheat Pita (included)
- 101: Gluten-Free Pita (+25 cents)

Protein Selection:
- 93: Sliced Lamb (included)
- 102: Grilled Chicken (included)
- 103: Grilled Pork (included)
- 104: Falafel (included)
- 105: No Protein (included)

Spread Selection (2 included):
- 91: YCG (included)
- 106: Hummus (included)
- 107: Garlic Spread (included)
- 108: Spicy Feta (included)

Topping Selection (up to 20 included):
- 89: Greeko de Gallo (included)
- 90: Marinated Cabbage (included)
- 92: Marinated Chickpeas (included)
- 95: Diced Tomatoes (included)
- 96: Sliced Onion (included)

BUILD YOUR OWN BOWL COMPONENTS:
Base Selection:
- 97: French Fries (included)
- 109: Rice Pilaf (included)
- 110: Power Grain Rice Mix (included)
- 111: Lettuce Base (included)
- 112: Cabbage Base (included)
- 113: Pita Chips (included)

Protein Selection (0 included, +$4.00 each):
- 93: Sliced Lamb (+400 cents)
- 102: Grilled Chicken (+400 cents)
- 103: Grilled Pork (+400 cents)
- 104: Falafel (+400 cents)
- 105: No Protein (free)

Spread Selection (2 included):
- 91: YCG (included)
- 106: Hummus (included)
- 107: Garlic Spread (included)
- 108: Spicy Feta (included)

Topping Selection (up to 20 included):
- 89: Greeko de Gallo (included)
- 90: Marinated Cabbage (included)
- 92: Marinated Chickpeas (included)
- 95: Diced Tomatoes (included)
- 96: Sliced Onion (included)
*/ 