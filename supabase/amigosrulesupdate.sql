-- Amigos Street Tacos - Final Menu Modification Rules Script
-- Version 5, Corrected at: 8:38 PM, Tuesday, October 7, 2025
-- FIX: Abandoned all automatic ID generation. Every rule_id is now manually assigned to guarantee execution.

BEGIN;

-- 1. Clear existing rules to start fresh
TRUNCATE TABLE item_rules, rule_components, rule_items RESTART IDENTITY CASCADE;

-- 2. Manually define ALL item rules with hardcoded IDs
INSERT INTO item_rules (rule_id, item_id, group_name, min_selection, max_selection, included_quantity)
OVERRIDING SYSTEM VALUE
VALUES
-- Mandatory Rules (IDs 1-14)
(1,70,'Select Taco Shell',1,1,1),(2,71,'Select Taco Shell',1,1,1),(3,72,'Select Taco Shell',1,1,1),(4,73,'Select Taco Shell',1,1,1),(5,74,'Select Taco Shell',1,1,1),(6,75,'Select Taco Shell',1,1,1),(7,76,'Select Taco Shell',1,1,1),
(8,36,'Select Taco Shell Type',1,1,1),(9,38,'Select Taco Shell Type',1,1,1),(10,41,'Select Taco Shell Type',1,1,1),(11,42,'Select Taco Shell Type',1,1,1),
(12,38,'Select Tamale Filling',1,1,1),(13,38,'Select Taco Meat',1,1,1),
(14,36,'Select Taco Meat',1,1,1),
-- Add Toppings Rules (IDs 15-71)
(15,1,'Add Toppings',0,16,0),(16,2,'Add Toppings',0,16,0),(17,3,'Add Toppings',0,16,0),(18,4,'Add Toppings',0,16,0),(19,5,'Add Toppings',0,16,0),
(20,6,'Add Toppings',0,16,0),(21,7,'Add Toppings',0,16,0),(22,8,'Add Toppings',0,16,0),(23,9,'Add Toppings',0,16,0),(24,10,'Add Toppings',0,16,0),
(25,11,'Add Toppings',0,16,0),(26,12,'Add Toppings',0,16,0),(27,13,'Add Toppings',0,16,0),(28,14,'Add Toppings',0,16,0),(29,15,'Add Toppings',0,16,0),
(30,16,'Add Toppings',0,16,0),(31,17,'Add Toppings',0,16,0),(32,18,'Add Toppings',0,16,0),(33,19,'Add Toppings',0,16,0),(34,20,'Add Toppings',0,16,0),(35,21,'Add Toppings',0,16,0),
(36,22,'Add Toppings',0,16,0),(37,23,'Add Toppings',0,16,0),(38,24,'Add Toppings',0,16,0),(39,25,'Add Toppings',0,16,0),(40,26,'Add Toppings',0,16,0),(41,27,'Add Toppings',0,16,0),
(42,28,'Add Toppings',0,16,0),(43,29,'Add Toppings',0,16,0),(44,30,'Add Toppings',0,16,0),(45,31,'Add Toppings',0,16,0),(46,32,'Add Toppings',0,16,0),(47,33,'Add Toppings',0,16,0),(48,34,'Add Toppings',0,16,0),(49,35,'Add Toppings',0,16,0),
(50,36,'Add Toppings',0,16,0),(51,37,'Add Toppings',0,16,0),(52,38,'Add Toppings',0,16,0),(53,39,'Add Toppings',0,16,0),(54,40,'Add Toppings',0,16,0),(55,41,'Add Toppings',0,16,0),(56,42,'Add Toppings',0,16,0),(57,43,'Add Toppings',0,16,0),(58,44,'Add Toppings',0,16,0),(59,45,'Add Toppings',0,16,0),
(60,70,'Add Toppings',0,16,0),(61,71,'Add Toppings',0,16,0),(62,72,'Add Toppings',0,16,0),(63,73,'Add Toppings',0,16,0),(64,74,'Add Toppings',0,16,0),(65,75,'Add Toppings',0,16,0),(66,76,'Add Toppings',0,16,0),
-- Remove Ingredients Rules (IDs 67-142)
(67,1,'Remove Ingredients',0,6,0),(68,2,'Remove Ingredients',0,5,0),(69,3,'Remove Ingredients',0,5,0),(70,4,'Remove Ingredients',0,6,0),(71,5,'Remove Ingredients',0,5,0),
(72,6,'Remove Ingredients',0,8,0),(73,7,'Remove Ingredients',0,6,0),(74,8,'Remove Ingredients',0,6,0),(75,9,'Remove Ingredients',0,8,0),(76,10,'Remove Ingredients',0,5,0),
(77,11,'Remove Ingredients',0,7,0),(78,12,'Remove Ingredients',0,5,0),(79,13,'Remove Ingredients',0,6,0),(80,14,'Remove Ingredients',0,5,0),(81,15,'Remove Ingredients',0,5,0),
(82,16,'Remove Ingredients',0,7,0),(83,17,'Remove Ingredients',0,6,0),(84,18,'Remove Ingredients',0,3,0),(85,19,'Remove Ingredients',0,5,0),(86,20,'Remove Ingredients',0,5,0),
(87,21,'Remove Ingredients',0,6,0),(88,22,'Remove Ingredients',0,6,0),(89,23,'Remove Ingredients',0,5,0),(90,24,'Remove Ingredients',0,5,0),(91,25,'Remove Ingredients',0,7,0),
(92,26,'Remove Ingredients',0,5,0),(93,27,'Remove Ingredients',0,7,0),(94,28,'Remove Ingredients',0,5,0),(95,29,'Remove Ingredients',0,5,0),(96,30,'Remove Ingredients',0,4,0),
(97,31,'Remove Ingredients',0,7,0),(98,32,'Remove Ingredients',0,8,0),(99,33,'Remove Ingredients',0,7,0),(100,34,'Remove Ingredients',0,7,0),(101,35,'Remove Ingredients',0,7,0),
(102,36,'Remove Ingredients',0,4,0),(103,37,'Remove Ingredients',0,3,0),(104,38,'Remove Ingredients',0,7,0),(105,39,'Remove Ingredients',0,7,0),(106,40,'Remove Ingredients',0,7,0),
(107,41,'Remove Ingredients',0,6,0),(108,42,'Remove Ingredients',0,6,0),(109,43,'Remove Ingredients',0,6,0),(110,44,'Remove Ingredients',0,4,0),(111,45,'Remove Ingredients',0,8,0),
(112,46,'Remove Ingredients',0,2,0),(113,47,'Remove Ingredients',0,2,0),(114,48,'Remove Ingredients',0,2,0),(115,49,'Remove Ingredients',0,2,0),(116,50,'Remove Ingredients',0,2,0),
(117,51,'Remove Ingredients',0,2,0),(118,52,'Remove Ingredients',0,2,0),(119,53,'Remove Ingredients',0,2,0),(120,54,'Remove Ingredients',0,1,0),(121,55,'Remove Ingredients',0,1,0),
(122,56,'Remove Ingredients',0,1,0),(123,57,'Remove Ingredients',0,1,0),(124,58,'Remove Ingredients',0,1,0),(125,59,'Remove Ingredients',0,1,0),(126,60,'Remove Ingredients',0,1,0),
(127,61,'Remove Ingredients',0,1,0),(128,62,'Remove Ingredients',0,1,0),(129,63,'Remove Ingredients',0,1,0),(130,64,'Remove Ingredients',0,1,0),(131,65,'Remove Ingredients',0,1,0),
(132,66,'Remove Ingredients',0,1,0),(133,67,'Remove Ingredients',0,1,0),(134,68,'Remove Ingredients',0,1,0),(135,69,'Remove Ingredients',0,1,0),(136,70,'Remove Ingredients',0,3,0),
(137,71,'Remove Ingredients',0,3,0),(138,72,'Remove Ingredients',0,3,0),(139,73,'Remove Ingredients',0,3,0),(140,74,'Remove Ingredients',0,3,0),(141,75,'Remove Ingredients',0,3,0),(142,76,'Remove Ingredients',0,3,0);

-- 3. Define Rule Components and Items for all rules
-- This section now references the hardcoded rule_id values defined above.

INSERT INTO rule_components (rule_id, component_id, upcharge_price) VALUES
-- Mandatory Rule Components
(1,43,0),(1,42,50),(1,45,50),(2,43,0),(2,42,50),(2,45,50),(3,43,0),(3,42,50),(3,45,50),(4,43,0),(4,42,50),(4,45,50),(5,43,0),(5,42,50),(5,45,50),(6,43,0),(6,42,50),(6,45,50),
(7,43,0),(7,42,50),(7,45,50),(8,43,0),(8,42,150),(8,45,150),(9,43,0),(9,42,50),(9,45,50),(10,43,0),(10,42,150),(10,45,150),(11,43,0),(11,42,150),(11,45,150),(12,2,0),(12,3,0);

INSERT INTO rule_items (rule_id, item_id, upcharge_price) VALUES
-- Mandatory Rule Items
(13,70,0),(13,71,0),(13,72,0),(13,73,0),(13,74,0),(13,75,0),(13,76,0),
(14,70,0),(14,71,0),(14,72,0),(14,73,0),(14,74,0),(14,75,0),(14,76,0);

-- Procedurally add components for the Add Toppings & Remove Ingredients rules
DO $$
DECLARE
    rule_record RECORD;
    topping_data RECORD;
    component_to_remove RECORD;
BEGIN
    -- Loop through all 'Add Toppings' rules (IDs 15-66)
    FOR rule_record IN SELECT rule_id, item_id FROM item_rules WHERE rule_id BETWEEN 15 AND 66 LOOP
        FOR topping_data IN
            SELECT * FROM (VALUES
                (21, 25), (19, 25), (18, 25), (20, 25), (22, 50), (27, 75),
                (28, 75), (30, 50), (31, 50), (23, 100), (24, 100), (26, 125),
                (29, 200), (7, 150), (4, 300), (15, 150)
            ) AS t (component_id, upcharge_price)
        LOOP
            INSERT INTO rule_components (rule_id, component_id, upcharge_price)
            VALUES (rule_record.rule_id, topping_data.component_id, topping_data.upcharge_price);
        END LOOP;
    END LOOP;

    -- Loop through all 'Remove Ingredients' rules (IDs 67-142)
    FOR rule_record IN SELECT rule_id, item_id FROM item_rules WHERE rule_id BETWEEN 67 AND 142 LOOP
        FOR component_to_remove IN SELECT component_id FROM item_components WHERE item_id = rule_record.item_id LOOP
            INSERT INTO rule_components (rule_id, component_id, upcharge_price)
            VALUES (rule_record.rule_id, component_to_remove.component_id, 0);
        END LOOP;
    END LOOP;
END $$;

COMMIT;