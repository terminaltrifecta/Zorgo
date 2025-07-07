-- Sample Orders and Order Items Injection SQL for Staging Schema (CORRECTED VERSION)
-- This file contains sample data that can be modified and injected into the database

-- =============================================================================
-- SAMPLE ORDERS WITH VARIOUS COMBINATIONS
-- =============================================================================

-- Order 1: Simple single item order
INSERT INTO staging.orders (
    customer_id,
    location_id,
    order_type_id,
    order_method,
    time_placed,
    time_requested,
    order_status
) VALUES (
    44,  -- casey donegan
    1,   -- Warren location
    1,   -- Test order type
    2,   -- Website order method
    NOW(),
    NOW() + INTERVAL '30 minutes',
    1    -- Being Prepared status
);

-- Get the order ID for reference
-- Use this pattern: (SELECT currval('staging.orders_order_id_seq'))

-- Order 2: Multiple items order  
INSERT INTO staging.orders (
    customer_id,
    location_id,
    order_type_id,
    order_method,
    time_placed,
    time_requested,
    order_status
) VALUES (
    46,  -- lane bryant
    2,   -- Fartcorp location
    1,   -- Test order type
    1,   -- Kiosk order method
    NOW(),
    NOW() + INTERVAL '45 minutes',
    1    -- Being Prepared status
);

-- Order 3: Large combo order
INSERT INTO staging.orders (
    customer_id,
    location_id,
    order_type_id,
    order_method,
    time_placed,
    time_requested,
    order_status
) VALUES (
    47,  -- john lentz
    3,   -- Jesus' Taco Shop location
    1,   -- Test order type
    4,   -- App order method
    NOW(),
    NOW() + INTERVAL '20 minutes',
    1    -- Being Prepared status
);

-- Order 4: Coffee order
INSERT INTO staging.orders (
    customer_id,
    location_id,
    order_type_id,
    order_method,
    time_placed,
    time_requested,
    order_status
) VALUES (
    48,  -- roberta shepherd
    1,   -- Warren location
    1,   -- Test order type
    3,   -- POS order method
    NOW(),
    NOW() + INTERVAL '15 minutes',
    1    -- Being Prepared status
);

-- Order 5: Family order
INSERT INTO staging.orders (
    customer_id,
    location_id,
    order_type_id,
    order_method,
    time_placed,
    time_requested,
    order_status
) VALUES (
    49,  -- caroline shepherd
    2,   -- Fartcorp location
    1,   -- Test order type
    2,   -- Website order method
    NOW(),
    NOW() + INTERVAL '35 minutes',
    1    -- Being Prepared status
);

-- =============================================================================
-- SAMPLE ORDER ITEMS - Using a more reliable approach
-- =============================================================================

-- First, let's create a temporary table to store our order IDs
CREATE TEMP TABLE temp_order_ids AS
SELECT order_id, customer_id, ROW_NUMBER() OVER (ORDER BY order_id DESC) as rn
FROM staging.orders 
WHERE order_id IN (
    SELECT order_id FROM staging.orders ORDER BY order_id DESC LIMIT 5
);

-- Order Items for Order 1 (Simple order - Build Your Own Gyro)
INSERT INTO staging.order_items (
    order_id,
    item_id,
    quantity,
    price_at_order,
    comments
) VALUES (
    (SELECT order_id FROM temp_order_ids WHERE rn = 5),  -- Most recent order (first one we inserted)
    4,      -- Build Your Own Gyro
    1,      -- Quantity
    1000,   -- Price at order (in cents)
    'Extra tzatziki sauce please'
);

-- Order Items for Order 2 (Multiple items - Gyro + Bowl + Drink)
INSERT INTO staging.order_items (
    order_id,
    item_id,
    quantity,
    price_at_order,
    comments
) VALUES 
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 4),  -- Second most recent order
    4,      -- Build Your Own Gyro
    1,      -- Quantity
    1000,   -- Price at order
    'Medium spice level'
),
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 4),  -- Same order
    5,      -- Build Your Own Bowl
    1,      -- Quantity
    1200,   -- Price at order
    'Add extra vegetables'
),
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 4),  -- Same order
    11,     -- Soft Drink
    1,      -- Quantity
    250,    -- Price at order
    'Coca-Cola'
);

-- Order Items for Order 3 (Large combo order - Multiple combos)
INSERT INTO staging.order_items (
    order_id,
    item_id,
    quantity,
    price_at_order,
    comments
) VALUES 
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 3),  -- Third most recent order
    7,      -- Gyro Combo - Soft Drink + French Fries
    2,      -- Quantity
    1500,   -- Price at order
    'One with Pepsi, one with Sprite'
),
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 3),  -- Same order
    8,      -- Gyro Combo - Soft Drink + Greek Fries
    1,      -- Quantity
    1600,   -- Price at order
    'Orange Fanta'
),
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 3),  -- Same order
    12,     -- Iced Tea
    2,      -- Quantity
    200,    -- Price at order
    'Sweet tea'
);

-- Order Items for Order 4 (Coffee order - Americano)
INSERT INTO staging.order_items (
    order_id,
    item_id,
    quantity,
    price_at_order,
    comments
) VALUES 
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 2),  -- Fourth most recent order
    2,      -- Americano
    2,      -- Quantity
    1130,   -- Price at order
    'One decaf, one regular'
),
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 2),  -- Same order
    1,      -- Test item
    1,      -- Quantity
    500,    -- Price at order
    'For testing purposes'
);

-- Order Items for Order 5 (Family order - Multiple items)
INSERT INTO staging.order_items (
    order_id,
    item_id,
    quantity,
    price_at_order,
    comments
) VALUES 
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 1),  -- Most recent order (last one we inserted)
    4,      -- Build Your Own Gyro
    3,      -- Quantity
    1000,   -- Price at order
    'All mild spice'
),
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 1),  -- Same order
    5,      -- Build Your Own Bowl
    2,      -- Quantity
    1200,   -- Price at order
    'One vegetarian, one with chicken'
),
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 1),  -- Same order
    11,     -- Soft Drink
    4,      -- Quantity
    250,    -- Price at order
    'Variety of sodas'
),
(
    (SELECT order_id FROM temp_order_ids WHERE rn = 1),  -- Same order
    9,      -- Gyro Combo - Iced Tea + French Fries
    1,      -- Quantity
    1450,   -- Price at order
    'Unsweet tea'
);

-- =============================================================================
-- ALTERNATIVE: SIMPLER APPROACH - Individual INSERT statements
-- =============================================================================

-- If you prefer a simpler approach, you can run these one at a time:

/*
-- Step 1: Insert one order
INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (50, 1, 1, 2, NOW(), NOW() + INTERVAL '25 minutes', 1);

-- Step 2: Get the order ID and insert items (run this immediately after step 1)
INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES 
  ((SELECT MAX(order_id) FROM staging.orders), 4, 1, 1000, 'No onions'),
  ((SELECT MAX(order_id) FROM staging.orders), 11, 1, 250, 'Diet Coke');
*/

-- =============================================================================
-- QUICK INDIVIDUAL ORDER TEMPLATES (run these one at a time)
-- =============================================================================

-- Template 1: Single item order
/*
INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (51, 2, 1, 1, NOW(), NOW() + INTERVAL '30 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES ((SELECT MAX(order_id) FROM staging.orders), 2, 1, 1130, 'Extra hot');
*/

-- Template 2: Multi-item order
/*
INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (52, 3, 1, 4, NOW(), NOW() + INTERVAL '40 minutes', 1);

INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES 
  ((SELECT MAX(order_id) FROM staging.orders), 7, 1, 1500, 'Dr. Pepper'),
  ((SELECT MAX(order_id) FROM staging.orders), 8, 1, 1600, 'Mountain Dew'),
  ((SELECT MAX(order_id) FROM staging.orders), 12, 2, 200, 'Unsweet tea');
*/

-- =============================================================================
-- AVAILABLE DATA REFERENCE
-- =============================================================================

/*
CUSTOMERS (you can use any of these customer_id values):
- 44: casey donegan
- 46: lane bryant  
- 47: john lentz
- 48: roberta shepherd
- 49: caroline shepherd
- 50: kaitlin archibald
- 51: jack giacobbe
- 52: jacob brown
- 53: adam baker
- 54: nathan taylor

LOCATIONS (you can use any of these location_id values):
- 1: Warren
- 2: Fartcorp
- 3: Jesus' Taco Shop

ITEMS (you can use any of these item_id values):
- 1: Test (500 cents)
- 2: Americano (1130 cents)
- 3: Regular (2000 cents)
- 4: Build Your Own Gyro (1000 cents)
- 5: Build Your Own Bowl (1200 cents)
- 7: Gyro Combo - Soft Drink + French Fries (1500 cents)
- 8: Gyro Combo - Soft Drink + Greek Fries (1600 cents)
- 9: Gyro Combo - Iced Tea + French Fries (1450 cents)
- 10: Gyro Combo - Iced Tea + Greek Fries (1550 cents)
- 11: Soft Drink (250 cents)
- 12: Iced Tea (200 cents)

ORDER METHODS (you can use any of these order_method values):
- 1: Kiosk
- 2: Website
- 3: POS
- 4: App

ORDER TYPES (currently only one available):
- 1: Test

ORDER STATUSES (currently only one available):
- 1: Being Prepared

PRICES: All prices are in cents (e.g., 1000 = $10.00)

COMMENTS: Can be any text string or NULL
*/ 