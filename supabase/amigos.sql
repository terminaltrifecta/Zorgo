-- Amigos Street Tacos Menu Database Population
-- FINAL, COMPREHENSIVE SCRIPT (Version 6)
-- This script includes a schema fix and all data corrections. Please run top-to-bottom.

-- STEP 1: Schema Correction for the 'rule_items' table.
-- This fixes the underlying database issue that caused previous errors.
-- WARNING: This will delete any existing data in the 'rule_items' table.
DROP TABLE IF EXISTS public.rule_items;
CREATE TABLE public.rule_items (
    option_id integer GENERATED ALWAYS AS IDENTITY NOT NULL,
    rule_id integer,
    item_id integer NOT NULL,
    upcharge_price bigint,
    CONSTRAINT rule_items_pkey PRIMARY KEY (option_id),
    CONSTRAINT rule_items_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(item_id),
    CONSTRAINT rule_items_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES public.item_rules(rule_id)
);
-- End of Schema Correction

-- STEP 2: Data Population

-- Insert Categories (Hardcoded category_id)
INSERT INTO categories (category_id, franchise_id, name) VALUES
(1, 1, 'Breakfast'),(2, 1, 'Burritos'),(3, 1, 'Quesadillas'),(4, 1, 'Burrito Bowls'),(5, 1, 'Gourmet Tacos'),
(6, 1, 'Amigos Specials'),(7, 1, 'Grab & Go'),(8, 1, 'Desserts'),(9, 1, 'Tacos'),(10, 1, 'Sides'),(11, 1, 'Beverages'),(12, 1, 'Dinners');

-- Insert Zorgo Ingredients (Hardcoded id)
INSERT INTO zorgo_ingredients (id, name) VALUES
(1,'Ground Beef'),(2,'Chicken Breast'),(3,'Pork Shoulder'),(4,'Raw Shrimp'),(5,'Beef Steak'),(6,'Mexican Chorizo'),(7,'Bacon'),(8,'Eggs'),(9,'Al Pastor Pork'),(10,'Suadero Beef'),
(11,'White Rice'),(12,'Black Beans Dry'),(13,'Pinto Beans Dry'),(14,'All-Purpose Flour'),(15,'Masa Harina'),(16,'Tomatoes'),(17,'White Onions'),(18,'Red Onions'),(19,'Cilantro'),(20,'Jalapeños'),
(21,'Bell Peppers'),(22,'Lettuce'),(23,'Avocados'),(24,'Limes'),(25,'Garlic'),(26,'Green Onions'),(27,'Serrano Peppers'),(28,'Poblano Peppers'),(29,'Corn'),(30,'Carrots'),
(31,'Cheddar Cheese'),(32,'Monterey Jack Cheese'),(33,'Mexican Crema'),(34,'Sour Cream'),(35,'Queso Fresco'),(36,'Oaxaca Cheese'),(37,'Heavy Cream'),(38,'Cream Cheese'),(39,'Milk'),(40,'Butter'),
(41,'Cotija Cheese'),(42,'Sweetened Condensed Milk'),(43,'Flour Tortillas Large'),(44,'Flour Tortillas Small'),(45,'Corn Tortillas'),(46,'Corn Tostada Shells'),(47,'Hard Taco Shells'),
(48,'Vegetable Oil'),(49,'Salt'),(50,'Black Pepper'),(51,'Cumin'),(52,'Chili Powder'),(53,'Paprika'),(54,'Oregano'),(55,'Bay Leaves'),(56,'Onion Powder'),(57,'Garlic Powder'),(58,'Cayenne Pepper'),
(59,'Lime Juice'),(60,'White Vinegar'),(61,'Mayonnaise'),(62,'Ketchup'),(63,'Hot Sauce'),(64,'Achiote Paste'),(65,'Sugar'),(66,'Vanilla Extract'),(67,'Cinnamon'),(68,'Chamoy'),(69,'Tajin'),
(70,'Mango'),(71,'Tamarind'),(72,'Coconut'),(73,'Horchata Mix'),(74,'Frozen French Fries'),(75,'Frozen Churros'),(76,'Tres Leches Cake'),(77,'Chocolate Cake'),(78,'Cheesecake'),
(79,'Tiramisu Cake'),(80,'Carrot Cake'),(81,'Tamales'),(82,'Brownie Mix'),(83,'Cookie Dough Balls');

-- Insert Ingredient Categories (Hardcoded category_id)
INSERT INTO ingredient_categories (category_id, franchise_id, name, is_edible) VALUES
(1,1,'Proteins',true),(2,1,'Grains & Legumes',true),(3,1,'Vegetables',true),(4,1,'Dairy',true),(5,1,'Tortillas & Shells',true),(6,1,'Spices & Seasonings',true),
(7,1,'Pantry Items',true),(8,1,'Dessert Ingredients',true),(9,1,'Mexican Specialties',true),(10,1,'Beverage Mixes',true),(11,1,'Processed Foods',true);

-- Insert Component Types (Hardcoded id)
INSERT INTO component_types (id, type_name) VALUES
(1,'Protein'),(2,'Vegetable'),(3,'Sauce'),(4,'Cheese'),(5,'Base'),(6,'Tortilla'),(7,'Garnish');

-- Insert Ingredients (Hardcoded id)
INSERT INTO ingredients (id, franchise_id, zorgo_ingredient_id, is_processed) VALUES
(1,1,1,false),(2,1,2,false),(3,1,3,false),(4,1,4,false),(5,1,5,false),(6,1,6,false),(7,1,7,false),(8,1,8,false),(9,1,9,false),(10,1,10,false),(11,1,11,false),(12,1,12,false),(13,1,13,false),
(14,1,14,false),(15,1,15,false),(16,1,16,false),(17,1,17,false),(18,1,18,false),(19,1,19,false),(20,1,20,false),(21,1,21,false),(22,1,22,false),(23,1,23,false),(24,1,24,false),(25,1,25,false),
(26,1,26,false),(27,1,27,false),(28,1,28,false),(29,1,29,false),(30,1,30,false),(31,1,31,false),(32,1,32,false),(33,1,33,false),(34,1,34,false),(35,1,35,false),(36,1,36,false),(37,1,37,false),
(38,1,38,false),(39,1,39,false),(40,1,40,false),(41,1,41,false),(42,1,42,false),(43,1,43,false),(44,1,44,false),(45,1,45,false),(46,1,46,false),(47,1,47,false),(48,1,48,false),(49,1,49,false),
(50,1,50,false),(51,1,51,false),(52,1,52,false),(53,1,53,false),(54,1,54,false),(55,1,55,false),(56,1,56,false),(57,1,57,false),(58,1,58,false),(59,1,59,false),(60,1,60,false),(61,1,61,false),
(62,1,62,false),(63,1,63,false),(64,1,64,false),(65,1,65,false),(66,1,66,false),(67,1,67,false),(68,1,68,false),(69,1,69,false),(70,1,70,false),(71,1,71,false),(72,1,72,false),(73,1,73,false),
(74,1,74,true),(75,1,75,true),(76,1,76,true),(77,1,77,true),(78,1,78,true),(79,1,79,true),(80,1,80,true),(81,1,81,true),(82,1,82,true),(83,1,83,true);

-- Insert Components (Hardcoded id) -- FIX: Added 'Tamale' component (id 60)
INSERT INTO components (id, franchise_id, name, component_type_id, serving_weight, in_container) VALUES
(1,1,'Seasoned Ground Beef',1,85,true),(2,1,'Grilled Chicken',1,85,true),(3,1,'Carnitas',1,85,true),(4,1,'Grilled Shrimp',1,70,true),(5,1,'Carne Asada',1,85,true),(6,1,'Chorizo',1,60,true),(7,1,'Bacon Bits',1,30,true),
(8,1,'Scrambled Eggs',1,100,true),(9,1,'Al Pastor',1,85,true),(10,1,'Suadero',1,85,true),(11,1,'Birria',1,100,true),(12,1,'Spanish Rice',5,120,true),(13,1,'Black Beans',5,80,true),(14,1,'Refried Beans',5,80,true),
(15,1,'French Fries',5,85,true),(16,1,'Grilled Onions',2,25,true),(17,1,'Grilled Peppers',2,30,true),(18,1,'Shredded Lettuce',2,20,true),(19,1,'Diced Tomatoes',2,25,true),(20,1,'Fresh Cilantro',7,5,true),
(21,1,'Diced Onions',2,15,true),(22,1,'Pickled Jalapeños',2,10,true),(23,1,'Shredded Cheddar',4,30,true),(24,1,'Mixed Cheese',4,30,true),(25,1,'Queso Fresco Crumbles',4,25,true),(26,1,'Nacho Cheese Sauce',4,60,true),
(27,1,'Sour Cream',4,30,true),(28,1,'Pico de Gallo',3,40,true),(29,1,'Guacamole',3,60,true),(30,1,'Salsa Verde',3,30,true),(31,1,'Salsa Roja',3,30,true),(32,1,'Ranch Dressing',3,30,true),(33,1,'Mole Sauce',3,45,true),
(34,1,'BBQ Sauce',3,20,true),(35,1,'Spicy Ranch',3,30,true),(36,1,'Chipotle Mayo',3,30,true),(37,1,'Consommé',3,120,true),(38,1,'Coleslaw',2,30,true),(39,1,'Mexican Street Corn',2,120,true),(40,1,'Spicy Street Corn',2,120,true),
(41,1,'Flour Tortilla Large',6,60,false),(42,1,'Flour Tortilla Small',6,35,false),(43,1,'Corn Tortilla',6,25,false),(44,1,'Corn Tostada Shell',6,15,false),(45,1,'Hard Taco Shell',6,12,false),(46,1,'Tortilla Chips',5,85,false),
(47,1,'Side Spanish Rice',5,120,true),(48,1,'Side Black Beans',5,80,true),(49,1,'Side Refried Beans',5,80,true),(50,1,'Horchata',5,250,true),(51,1,'Tres Leches Cake Slice',5,150,true),(52,1,'Chocolate Cake Slice',5,130,true),
(53,1,'Cheesecake Slice',5,120,true),(54,1,'Mini Cheesecake',5,60,true),(55,1,'Tiramisu Slice',5,140,true),(56,1,'Carrot Cake Slice',5,135,true),(57,1,'Churro',5,45,false),(58,1,'Rice Pudding Cup',5,100,true),(59,1,'Mangonada Cup',5,200,true),
(60,1,'Tamale',5,120,false);

-- Insert Base Items (Hardcoded base_item_id, removed status_id)
INSERT INTO base_items (base_item_id, franchise_id, name, category_id) VALUES
(1,1,'Breakfast Burrito',1),(2,1,'Breakfast Tacos',1),(3,1,'Huevos Rancheros',1),(4,1,'California Burrito',2),(5,1,'Chicken Fajitas Burrito',2),(6,1,'Carne Asada Burrito',2),
(7,1,'Grilled Veggies Burrito',2),(8,1,'Beef and Cheese Burrito',2),(9,1,'California Quesadilla',3),(10,1,'Chicken Quesadilla',3),(11,1,'BBQ Chicken Quesadilla',3),(12,1,'Carne Asada Quesadilla',3),
(13,1,'Shrimp Quesadilla',3),(14,1,'Grilled Chicken Bowl',4),(15,1,'Grilled Vegetables Bowl',4),(16,1,'Chicken Mole Bowl',4),(17,1,'Carne Asada Bowl',4),(18,1,'Chicken Fajitas Bowl',4),
(19,1,'Taco Salad Bowl',4),(20,1,'Meatlovers Taco',5),(21,1,'Taco Ranchero',5),(22,1,'Quesadilla Ranchera',5),(23,1,'Taco Loco',5),(24,1,'Taco Campechano',5),(25,1,'Veggie Taco',5),
(26,1,'Grilled Chicken Taco',9),(27,1,'Carne Asada Taco',9),(28,1,'Suadero Taco',9),(29,1,'Carnitas Taco',9),(30,1,'Ground Beef Taco',9),(31,1,'Al Pastor Taco',9),(32,1,'Chorizo Taco',9),
(33,1,'Shrimp Tostada',6),(34,1,'Shrimp Tacos',6),(35,1,'Birria Tacos',6),(36,1,'Asada Fries',6),(37,1,'Nacho Supreme',6),(38,1,'Crunch Wrap',6),(39,1,'Torta w/ Fries',6),(40,1,'Crunch Birria',6),
(41,1,'Chips and Salsa',7),(42,1,'Chips and Guacamole',7),(43,1,'Chips and Queso',7),(44,1,'Tres Leches Cake',8),(45,1,'Chocolate Cake',8),(46,1,'Cheesecake',8),(47,1,'Mini Cheesecake',8),
(48,1,'Tiramisu',8),(49,1,'Carrot Cake',8),(50,1,'Churros',8),(51,1,'Rice Pudding',8),(52,1,'Street Corn',8),(53,1,'Spicy Street Corn',8),(54,1,'Mangonada',8),(55,1,'Horchata',11),
(56,1,'Tamales',10),(57,1,'Rice',10),(58,1,'Beans',10),(59,1,'Chorizo and Chips',7),(60,1,'Taco Dinner',12),(61,1,'Tamales Dinner',12),(62,1,'Combo Dinner',12),(63,1,'Enchiladas Dinner',12),
(64,1,'Chimichanga Dinner',12),(65,1,'Birria Taco Dinner',12),(66,1,'Shrimp Taco Dinner',12),(67,1,'Birria Noodles',6),(68,1,'Quesabirria Dinner',12),(69,1,'Chicken Tostada',6);

-- Insert Items (Hardcoded item_id, removed status_id)
INSERT INTO items (item_id, base_item_id, name, price) VALUES
(1,1,'Breakfast Burrito #1',700),(2,1,'Breakfast Burrito #2',700),(3,1,'Breakfast Burrito #3',700),(4,2,'Breakfast Tacos',700),(5,3,'Huevos Rancheros',700),
(6,4,'California Burrito',1100),(7,5,'Chicken Fajitas Burrito',1100),(8,6,'Carne Asada Burrito',1100),(9,7,'Grilled Veggies Burrito',1100),(10,8,'Beef and Cheese Burrito',1100),
(11,9,'California Quesadilla',1100),(12,10,'Chicken Quesadilla',1100),(13,11,'BBQ Chicken Quesadilla',1100),(14,12,'Carne Asada Quesadilla',1200),(15,13,'Shrimp Quesadilla',1300),
(16,14,'Grilled Chicken Bowl',1200),(17,15,'Grilled Vegetables Bowl',1200),(18,16,'Chicken Mole Bowl',1200),(19,17,'Carne Asada Bowl',1200),(20,18,'Chicken Fajitas Bowl',1200),(21,19,'Taco Salad Bowl',1200),
(22,20,'Meatlovers Taco',395),(23,21,'Taco Ranchero',395),(24,22,'Quesadilla Ranchera',395),(25,23,'Taco Loco',395),(26,24,'Taco Campechano',395),(27,25,'Veggie Taco',395),
(28,33,'Shrimp Tostada',425),(29,34,'Shrimp Tacos',1400),(30,35,'Birria Tacos',1400),(31,36,'Asada Fries',1350),(32,37,'Nacho Supreme',1350),(33,38,'Crunch Wrap',1400),(34,39,'Torta w/ Fries',1300),(35,40,'Crunch Birria',1300),
(36,60,'Taco Dinner',1400),(37,61,'Tamales Dinner',1400),(38,62,'Combo Dinner',1400),(39,63,'Enchiladas Dinner',1400),(40,64,'Chimichanga Dinner',1500),(41,65,'Birria Taco Dinner',1600),(42,66,'Shrimp Taco Dinner',1600),(43,69,'Chicken Tostada',400),(44,67,'Birria Noodles',1100),(45,68,'Quesabirria Dinner',1800),
(46,41,'Chips & Salsa',350),(47,42,'Chips & Guacamole',500),(48,43,'Chips & Queso',550),(49,41,'Chips & Salsa (8 oz)',675),(50,42,'Chips & Guacamole (8 oz)',900),(51,41,'Chips & Salsa (12 oz)',1000),(52,42,'Chips & Guacamole (12 oz)',1350),
(53,59,'Chorizo & Chips',1100),(54,56,'Tamales',250),(55,57,'Side Rice',375),(56,58,'Side Beans',375),
(57,44,'Tres Leches Cake',550),(58,45,'Chocolate Cake',550),(59,46,'Cheesecake',550),(60,47,'Mini Cheesecake',325),(61,48,'Tiramisu',475),(62,49,'Carrot Cake',475),(63,50,'Churros',250),
(64,51,'Rice Pudding',475),(65,52,'Street Corn',400),(66,53,'Spicy Street Corn',550),(67,54,'Mangonada',625),
(68,55,'Horchata Large',450),(69,55,'Horchata Small',350),
(70,26,'Grilled Chicken Taco',300),(71,27,'Carne Asada Taco',300),(72,28,'Suadero Taco',300),(73,29,'Carnitas Taco',300),(74,30,'Ground Beef Taco',300),(75,31,'Al Pastor Taco',300),(76,32,'Chorizo Taco',300);

-- Create Item Rules (Hardcoded rule_id)
INSERT INTO item_rules (rule_id, item_id, group_name, min_selection, max_selection, included_quantity) VALUES
(1,70,'Select Taco Shell',1,1,1),(2,71,'Select Taco Shell',1,1,1),(3,72,'Select Taco Shell',1,1,1),(4,73,'Select Taco Shell',1,1,1),(5,74,'Select Taco Shell',1,1,1),(6,75,'Select Taco Shell',1,1,1),(7,76,'Select Taco Shell',1,1,1),
(8,36,'Select Taco Shell Type',1,1,1),(9,38,'Select Taco Shell Type',1,1,1),(10,41,'Select Taco Shell Type',1,1,1),(11,42,'Select Taco Shell Type',1,1,1),
(12,38,'Select Tamale Filling',1,1,1),(13,38,'Select Taco Meat',1,1,1),
(14,36,'Select Taco Meat',1,1,1),
(15,6,'Add Toppings',0,8,0),(16,7,'Add Toppings',0,8,0),(17,8,'Add Toppings',0,8,0),(18,9,'Add Toppings',0,8,0),(19,10,'Add Toppings',0,8,0),(20,11,'Add Toppings',0,6,0),(21,12,'Add Toppings',0,6,0),
(22,13,'Add Toppings',0,6,0),(23,14,'Add Toppings',0,6,0),(24,15,'Add Toppings',0,6,0),(25,16,'Add Toppings',0,8,0),(26,17,'Add Toppings',0,8,0),(27,18,'Add Toppings',0,8,0),(28,19,'Add Toppings',0,8,0),
(29,20,'Add Toppings',0,8,0),(30,21,'Add Toppings',0,8,0),(31,22,'Add Toppings',0,5,0),(32,23,'Add Toppings',0,5,0),(33,24,'Add Toppings',0,5,0),(34,25,'Add Toppings',0,5,0),(35,26,'Add Toppings',0,5,0),
(36,27,'Add Toppings',0,5,0),(37,28,'Add Toppings',0,5,0),(38,31,'Add Toppings',0,6,0),(39,36,'Add Toppings',0,8,0),(40,38,'Add Toppings',0,8,0),(41,39,'Add Toppings',0,8,0),(42,41,'Add Toppings',0,8,0);

-- Create Rule Components
INSERT INTO rule_components (rule_id, component_id, upcharge_price) VALUES
(1,43,0),(1,42,50),(1,45,50),(2,43,0),(2,42,50),(2,45,50),(3,43,0),(3,42,50),(3,45,50),(4,43,0),(4,42,50),(4,45,50),(5,43,0),(5,42,50),(5,45,50),(6,43,0),(6,42,50),(6,45,50),
(7,43,0),(7,42,50),(7,45,50),(8,43,0),(8,42,150),(8,45,150),(9,43,0),(9,42,50),(9,45,50),(10,43,0),(10,42,150),(10,45,150),(11,43,0),(11,42,150),(11,45,150),(12,2,0),(12,3,0),
(15,23,50),(15,24,50),(15,25,75),(15,28,50),(15,29,75),(15,27,50),(15,18,25),(15,19,25),(16,23,50),(16,24,50),(16,25,75),(16,28,50),(16,29,75),(16,27,50),(16,18,25),(16,19,25),
(17,23,50),(17,24,50),(17,25,75),(17,28,50),(17,29,75),(17,27,50),(17,18,25),(17,19,25),(18,23,50),(18,24,50),(18,25,75),(18,28,50),(18,29,75),(18,27,50),(18,18,25),(18,19,25),
(19,23,50),(19,24,50),(19,25,75),(19,28,50),(19,29,75),(19,27,50),(19,18,25),(19,19,25),(20,28,50),(20,29,75),(20,27,50),(20,18,25),(20,19,25),(20,7,75),(21,28,50),(21,29,75),
(21,27,50),(21,18,25),(21,19,25),(21,7,75),(22,28,50),(22,29,75),(22,27,50),(22,18,25),(22,19,25),(22,7,75),(23,28,50),(23,29,75),(23,27,50),(23,18,25),(23,19,25),(23,7,75),
(24,28,50),(24,29,75),(24,27,50),(24,18,25),(24,19,25),(24,7,75),(25,23,50),(25,24,50),(25,25,75),(25,28,50),(25,29,75),(25,27,50),(25,18,25),(25,19,25),(26,23,50),(26,24,50),
(26,25,75),(26,28,50),(26,29,75),(26,27,50),(26,18,25),(26,19,25),(27,23,50),(27,24,50),(27,25,75),(27,28,50),(27,29,75),(27,27,50),(27,18,25),(27,19,25),(28,23,50),(28,24,50),
(28,25,75),(28,28,50),(28,29,75),(28,27,50),(28,18,25),(28,19,25),(29,23,50),(29,24,50),(29,25,75),(29,28,50),(29,29,75),(29,27,50);

-- Create Rule Items
INSERT INTO rule_items (rule_id, item_id, upcharge_price) VALUES
(13,70,0),(13,71,0),(13,72,0),(13,73,0),(13,74,0),(13,75,0),(13,76,0),
(14,70,0),(14,71,0),(14,72,0),(14,73,0),(14,74,0),(14,75,0),(14,76,0);

-- Link Components to Ingredients -- FIX: Added link for 'Tamale' component (id 60)
INSERT INTO component_ingredients (component_id, ingredient_id, grams_per_serving) VALUES
(1,1,80),(1,49,1),(1,51,2),(1,52,1),(1,56,1),(2,2,85),(2,49,1),(2,50,0.5),(2,48,3),(3,3,85),(3,49,1),(3,51,1),(3,55,1),(3,25,2),(4,4,70),(4,49,1),(4,25,2),(4,48,2),(4,24,3),(5,5,85),
(5,49,1),(5,24,5),(5,25,2),(5,48,2),(6,6,60),(6,48,2),(7,7,30),(8,8,100),(8,40,5),(8,49,1),(9,9,85),(9,64,3),(9,21,2),(9,49,1),(10,10,85),(10,49,1),(10,48,3),(10,25,2),(11,5,90),
(11,28,2),(11,21,3),(11,55,1),(11,25,3),(11,17,5),(12,11,100),(12,16,15),(12,17,8),(12,25,3),(12,48,5),(13,12,75),(13,17,5),(13,25,2),(13,51,1),(13,49,1),(14,13,75),(14,48,3),(14,17,5),
(14,49,1),(15,74,85),(16,17,25),(16,48,2),(17,21,30),(17,48,2),(17,49,0.5),(18,22,20),(19,16,25),(20,19,5),(21,17,15),(22,20,8),(22,60,2),(22,49,0.5),(23,31,30),(24,31,15),(24,32,15),
(25,35,25),(26,31,25),(26,39,10),(26,40,5),(26,49,1),(27,34,30),(28,16,20),(28,17,10),(28,19,3),(28,20,2),(28,59,5),(29,23,50),(29,17,5),(29,19,2),(29,59,3),(29,49,1),(30,16,15),
(30,20,8),(30,19,3),(30,17,5),(30,25,2),(31,16,20),(31,20,5),(31,17,5),(31,25,2),(31,49,1),(32,61,15),(32,34,10),(32,60,3),(32,49,1),(32,56,1),(33,71,20),(33,52,5),(33,67,10),
(33,65,8),(33,16,2),(34,62,8),(34,65,5),(34,60,4),(34,53,2),(34,16,1),(35,61,15),(35,34,8),(35,63,3),(35,58,2),(35,49,1),(36,61,20),(36,28,5),(36,58,3),(36,59,2),(37,5,30),
(37,17,10),(37,25,5),(37,55,2),(37,49,2),(38,22,20),(38,61,5),(38,60,3),(38,65,2),(39,29,100),(39,61,10),(39,69,5),(39,41,5),(39,59,5),(40,29,100),(40,61,10),(40,69,2),(40,58,2),
(41,43,60),(42,44,35),(43,45,25),(44,46,15),(45,47,12),(46,45,80),(46,48,5),(46,49,1),(47,11,100),(47,16,15),(47,17,8),(47,25,3),(47,48,5),(48,12,75),(48,17,5),(48,25,2),(48,51,1),
(48,49,1),(49,13,75),(49,48,3),(49,17,5),(49,49,1),(50,73,50),(50,39,180),(50,42,15),(50,67,5),(51,76,150),(52,77,130),(53,78,120),(54,78,60),(55,79,140),(56,80,135),(57,75,45),
(58,11,60),(58,39,30),(58,65,8),(58,67,2),(58,66,1),(59,70,120),(59,68,15),(59,69,3),(59,71,5),(59,59,10),
(60,81,120);

-- Link Items to Components -- FIX: Corrected component_id for 'Tamales Dinner' (item 37) to use new component 60.
INSERT INTO item_components (item_id, component_id, servings_per_item) VALUES
(1,6,1),(1,8,1),(1,16,0.5),(1,19,0.3),(1,20,0.1),(1,41,1),(2,7,1),(2,8,1),(2,23,1),(2,15,1),(2,41,1),(3,5,1),(3,8,1),(3,28,1),(3,24,1),(3,41,1),(4,13,1),(4,8,2),(4,6,1),
(4,25,1),(4,20,0.2),(4,43,2),(5,8,1.5),(5,16,1),(5,19,0.5),(5,20,0.1),(5,43,3),(6,12,1),(6,13,1),(6,24,1),(6,2,1),(6,16,0.5),(6,19,0.3),(6,20,0.1),(6,41,1),(7,12,1),(7,16,0.5),
(7,17,0.5),(7,19,0.3),(7,2,1),(7,41,1),(8,12,1),(8,13,1),(8,5,1),(8,16,0.5),(8,17,0.5),(8,41,1),(9,12,1),(9,13,1),(9,24,1),(9,16,0.5),(9,21,0.3),(9,19,0.3),(9,17,0.5),(9,41,1),
(10,12,1),(10,14,1),(10,1,1),(10,23,1),(10,41,1),(11,2,1),(11,18,0.5),(11,24,1.5),(11,32,0.5),(11,7,0.5),(11,29,0.5),(11,41,2),(12,2,1),(12,24,1.5),(12,16,0.3),(12,17,0.3),(12,41,2),
(13,2,1),(13,24,1.5),(13,16,0.3),(13,17,0.3),(13,34,0.5),(13,41,2),(14,5,1),(14,24,1.5),(14,16,0.3),(14,17,0.3),(14,41,2),(15,4,1),(15,24,1.5),(15,16,0.3),(15,17,0.3),(15,41,2),
(16,12,1),(16,13,1),(16,2,1),(16,16,0.5),(16,17,0.5),(16,29,1),(16,46,0.5),(17,12,1),(17,13,1),(17,16,0.5),(17,17,0.5),(17,19,0.3),(17,29,1),(18,12,1),(18,2,1),(18,33,1),(19,12,1),
(19,13,1),(19,5,1),(19,16,0.5),(19,17,0.5),(20,12,1),(20,2,1),(20,16,0.5),(20,17,0.5),(20,19,0.3),(21,12,1),(21,18,1),(21,1,1),(21,28,1),(21,24,0.5),(21,35,0.5),(22,3,0.3),(22,2,0.3),
(22,5,0.4),(22,20,0.1),(22,21,0.2),(22,43,1),(23,24,0.5),(23,2,1),(23,20,0.1),(23,21,0.2),(23,44,1),(24,24,0.5),(24,2,1),(24,20,0.1),(24,21,0.2),(24,42,1),(25,24,0.3),(25,5,0.5),
(25,4,0.3),(25,38,0.5),(25,28,0.5),(25,32,0.3),(25,43,1),(26,5,0.5),(26,6,0.5),(26,20,0.1),(26,21,0.2),(26,43,1),(27,12,0.5),(27,14,0.5),(27,16,0.3),(27,17,0.3),(27,28,0.5),
(27,29,0.5),(27,43,1),(28,44,1),(28,38,0.5),(28,28,0.5),(28,4,1),(28,35,0.5),(29,43,3),(29,38,1.5),(29,28,1.5),(29,4,3),(29,35,1.5),(30,43,3),(30,24,1.5),(30,11,3),(30,37,1),
(31,15,2),(31,26,1),(31,24,0.5),(31,5,1),(31,28,1),(31,29,1),(31,35,0.5),(32,46,2),(32,14,1),(32,26,1),(32,24,0.5),(32,1,1),(32,28,1),(32,29,1),(32,35,0.5),(33,14,0.5),
(33,1,1),(33,18,0.5),(33,24,0.5),(33,27,0.5),(33,41,1),(33,45,1),(34,14,0.5),(34,24,0.5),(34,2,1),(34,18,0.5),(34,29,0.5),(34,21,0.2),(34,15,1),(35,41,1),(35,37,0.5),
(35,24,1),(35,11,1),(35,20,0.1),(35,21,0.2),(35,44,1),(35,37,1),(36,43,3),(36,2,3),(36,47,1),(36,48,1),(37,60,3),(37,47,1),(37,48,1),(38,2,1.5),(38,24,0.75),(38,42,2),
(38,60,1),(38,43,1),(38,47,1),(38,48,1),(39,2,3),(39,43,3),(39,30,1.5),(39,24,1),(39,18,0.5),(39,47,1),(39,48,1),(40,2,1),(40,12,1),(40,13,1),(40,24,0.5),(40,41,1),
(40,47,1),(40,48,1),(41,43,3),(41,11,3),(41,24,1.5),(41,47,1),(41,48,1),(41,37,1),(42,43,3),(42,4,3),(42,38,1.5),(42,28,1.5),(42,47,1),(42,48,1),(43,44,1),(43,14,0.5),
(43,2,1),(43,18,0.5),(43,25,0.5),(43,30,0.5),(44,37,2),(44,11,1),(44,20,0.1),(44,21,0.2),(45,41,2),(45,11,1),(45,24,1.5),(45,20,0.1),(45,21,0.2),(45,47,1),(45,48,1),(45,37,1),
(46,46,1),(46,31,1),(47,46,1),(47,29,1),(48,46,1),(48,26,1),(49,46,1.3),(49,31,1.3),(50,46,1.3),(50,29,1.3),(51,46,2),(51,31,2),(52,46,2),(52,29,2),(53,46,1.5),(53,6,1),(54,60,1),
(55,47,1),(56,48,1),(57,51,1),(58,52,1),(59,53,1),(60,54,1),(61,55,1),(62,56,1),(63,57,1),(64,58,1),(65,39,1),(66,40,1),(67,59,1),(68,50,1.2),(69,50,0.8),(70,2,1),(70,20,0.1),
(70,21,0.2),(71,5,1),(71,20,0.1),(71,21,0.2),(72,10,1),(72,20,0.1),(72,21,0.2),(73,3,1),(73,20,0.1),(73,21,0.2),(74,1,1),(74,20,0.1),(74,21,0.2),(75,9,1),(75,20,0.1),(75,21,0.2),
(76,6,1),(76,20,0.1),(76,21,0.2);

COMMIT;