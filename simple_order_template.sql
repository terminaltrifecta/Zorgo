-- SIMPLE ORDER INJECTION TEMPLATE
-- Copy and modify these templates to create your own orders

-- =============================================================================
-- TEMPLATE 1: SINGLE ITEM ORDER
-- =============================================================================

-- Step 1: Insert the order
INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (
    44,  -- CHANGE ME: Customer ID (44-54 available)
    1,   -- CHANGE ME: Location ID (1=Warren, 2=Fartcorp, 3=Jesus' Taco Shop)
    1,   -- Order Type (keep as 1)
    2,   -- CHANGE ME: Order Method (1=Kiosk, 2=Website, 3=POS, 4=App)
    NOW(), 
    NOW() + INTERVAL '30 minutes',  -- CHANGE ME: Time interval
    1    -- Order Status (keep as 1)
);

-- Step 2: Insert the order items (run immediately after Step 1)
INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES (
    (SELECT MAX(order_id) FROM staging.orders), 
    4,     -- CHANGE ME: Item ID (see reference below)
    1,     -- CHANGE ME: Quantity
    1000,  -- CHANGE ME: Price in cents
    'Extra tzatziki sauce'  -- CHANGE ME: Comments (or NULL)
);

-- =============================================================================
-- TEMPLATE 2: MULTI-ITEM ORDER
-- =============================================================================

-- Step 1: Insert the order
INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (
    46,  -- CHANGE ME: Customer ID
    2,   -- CHANGE ME: Location ID
    1,   -- Order Type (keep as 1)
    1,   -- CHANGE ME: Order Method
    NOW(), 
    NOW() + INTERVAL '45 minutes',  -- CHANGE ME: Time interval
    1    -- Order Status (keep as 1)
);

-- Step 2: Insert multiple order items (run immediately after Step 1)
INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES 
  ((SELECT MAX(order_id) FROM staging.orders), 4, 1, 1000, 'Medium spice'),     -- CHANGE ME: Item details
  ((SELECT MAX(order_id) FROM staging.orders), 5, 1, 1200, 'Extra vegetables'), -- CHANGE ME: Item details
  ((SELECT MAX(order_id) FROM staging.orders), 11, 1, 250, 'Coca-Cola');        -- CHANGE ME: Item details

-- =============================================================================
-- TEMPLATE 3: LARGE FAMILY ORDER
-- =============================================================================

-- Step 1: Insert the order
INSERT INTO staging.orders (customer_id, location_id, order_type_id, order_method, time_placed, time_requested, order_status) 
VALUES (
    47,  -- CHANGE ME: Customer ID
    3,   -- CHANGE ME: Location ID
    1,   -- Order Type (keep as 1)
    4,   -- CHANGE ME: Order Method
    NOW(), 
    NOW() + INTERVAL '20 minutes',  -- CHANGE ME: Time interval
    1    -- Order Status (keep as 1)
);

-- Step 2: Insert multiple order items (run immediately after Step 1)
INSERT INTO staging.order_items (order_id, item_id, quantity, price_at_order, comments) 
VALUES 
  ((SELECT MAX(order_id) FROM staging.orders), 7, 2, 1500, 'Pepsi and Sprite'),  -- CHANGE ME: Item details
  ((SELECT MAX(order_id) FROM staging.orders), 8, 1, 1600, 'Orange Fanta'),      -- CHANGE ME: Item details
  ((SELECT MAX(order_id) FROM staging.orders), 12, 2, 200, 'Sweet tea'),         -- CHANGE ME: Item details
  ((SELECT MAX(order_id) FROM staging.orders), 4, 1, 1000, 'No onions');         -- CHANGE ME: Item details

-- =============================================================================
-- QUICK REFERENCE - AVAILABLE DATA
-- =============================================================================

/*
CUSTOMERS (use these customer_id values):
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

LOCATIONS (use these location_id values):
- 1: Warren
- 2: Fartcorp
- 3: Jesus' Taco Shop

ITEMS (use these item_id values):
- 1: Test (500 cents = $5.00)
- 2: Americano (1130 cents = $11.30)
- 3: Regular (2000 cents = $20.00)
- 4: Build Your Own Gyro (1000 cents = $10.00)
- 5: Build Your Own Bowl (1200 cents = $12.00)
- 7: Gyro Combo - Soft Drink + French Fries (1500 cents = $15.00)
- 8: Gyro Combo - Soft Drink + Greek Fries (1600 cents = $16.00)
- 9: Gyro Combo - Iced Tea + French Fries (1450 cents = $14.50)
- 10: Gyro Combo - Iced Tea + Greek Fries (1550 cents = $15.50)
- 11: Soft Drink (250 cents = $2.50)
- 12: Iced Tea (200 cents = $2.00)

ORDER METHODS (use these order_method values):
- 1: Kiosk
- 2: Website
- 3: POS
- 4: App

ORDER TYPES (currently only one available):
- 1: Test

ORDER STATUSES (currently only one available):
- 1: Being Prepared

IMPORTANT NOTES:
- All prices are in cents (1000 = $10.00)
- Comments can be any text or NULL
- Always run the order insert first, then the order items
- Use NOW() for current timestamp
- Use NOW() + INTERVAL 'X minutes' for future timestamps
*/ 