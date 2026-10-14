-- Zestia catering a-la-carte: the Greek Nacho Bar, a Greek Nacho side tray, a Sugar
-- Cookie, two lemonade jugs, and an "Extra toppings" rule on both bars. Then the
-- catering form's tabs (franchise_feature_config.catering.sections) and the bulk
-- discount made order-wide.
--
-- Prices are placeholders until Zestia sends final ones: Nacho Bar $10.50/person,
-- Nacho Tray $3.49/person, Sugar Cookie $1.99, jugs $14.99 (serve ~5), Greeko de
-- Gallo +$0.50/person, Feta +$0.75/person.
--
-- Portions are an MVP scaled down from the restaurant Greek Nachos entree (16 chips,
-- 2 oz grilled onion, 2 oz grilled jalapeño, 4 oz Greeko de Gallo, 4 oz feta, ~2 oz
-- Freaky Greeky). The bar is ~3/4 of that per person — it's a buffet line with sides
-- next to it, the same way the Gyro Bar's 4.4 oz protein sits under a plated gyro.
-- The side tray is half the bar. Protein on the bar comes from its Protein Choice
-- picks (components 313-315, 338), as on the Gyro Bar.
--
--                     entree   bar/person   tray/person
--   pita chips          16         12            6       (component 340, count)
--   grilled onion       2 oz      1.5 oz      0.75 oz
--   grilled jalapeño    2 oz      1.5 oz      0.75 oz
--   Greeko de Gallo     4 oz       3 oz        1.5 oz
--   feta (345)          4 oz       3 oz        1.5 oz
--   Freaky Greeky       2 oz      1.5 oz      0.75 oz
--
-- A component's serving_weight is ounces per serving; item_components.servings_per_item
-- is servings per person. Greeko de Gallo's serving is 2 oz because that is also what
-- one "extra" of it adds per person on the toppings rule; feta's existing 1 oz serving
-- does the same job.
--
-- The Nacho Tray is packed like the Greek Salad Tray (behavior 4: half a tray, plus
-- half per 12 guests) — its own behavior row so re-tuning one doesn't move the other.
--
-- Guarded on the Nacho Bar's name: applying this twice is a no-op.

do $$
declare
	franchise constant int := 15;
	catering constant int := 231;
	gyro_bar constant int := 348;

	c_greeko int;
	c_onion int;
	c_jalapeno int;
	c_freaky int;
	c_nacho_tray int;
	c_sugar int;
	c_strawberry int;
	c_mango int;
	tray_behavior int;

	b_nacho_bar int;
	i_nacho_bar int;
	b_nacho_tray int;
	i_nacho_tray int;
	b_sugar int;
	i_sugar int;
	b_strawberry int;
	i_strawberry int;
	b_mango int;
	i_mango int;

	r int;
	r_toppings_gyro int;
	r_toppings_nacho int;
begin
	if exists (select 1 from base_items where franchise_id = franchise and name = 'Greek Nacho Bar') then
		raise notice 'Greek Nacho Bar already exists; skipping';
		return;
	end if;

	-- Components ------------------------------------------------------------------
	insert into components (name, franchise_id, component_type_id, measurement_type, serving_weight, display_unit, description)
	values ('Greeko de Gallo', franchise, 2, 'weight', 2, null, 'Tomato, cucumber, garlic and parsley.')
	returning id into c_greeko;
	insert into components (name, franchise_id, component_type_id, measurement_type, serving_weight)
	values ('Grilled Onion', franchise, 2, 'weight', 1.5)
	returning id into c_onion;
	insert into components (name, franchise_id, component_type_id, measurement_type, serving_weight)
	values ('Grilled Jalapeño', franchise, 2, 'weight', 1.5)
	returning id into c_jalapeno;
	insert into components (name, franchise_id, component_type_id, measurement_type, serving_weight)
	values ('Freaky Greeky Sauce', franchise, 3, 'weight', 1.5)
	returning id into c_freaky;
	insert into components (name, franchise_id, component_type_id, measurement_type, display_unit)
	values ('Greek Nacho Tray', franchise, 5, 'count', 'trays')
	returning id into c_nacho_tray;
	insert into components (name, franchise_id, component_type_id, measurement_type, display_unit)
	values ('Sugar Cookies', franchise, 1, 'count', 'cookies')
	returning id into c_sugar;
	insert into components (name, franchise_id, component_type_id, measurement_type, display_unit)
	values ('Strawberry Lemonade', franchise, 15, 'count', 'jugs')
	returning id into c_strawberry;
	insert into components (name, franchise_id, component_type_id, measurement_type, display_unit)
	values ('Mango Pineapple Lemonade', franchise, 15, 'count', 'jugs')
	returning id into c_mango;

	insert into component_quantity_behaviors (headcount_threshold, starting_amount, step_size, step_interval)
	values (1, 0.5, 0.5, 12)
	returning id into tray_behavior;

	-- Items: one base item + one item each (no new variants) ---------------------------
	insert into base_items (franchise_id, name, status_id, category_id, per_person, description)
	values (franchise, 'Greek Nacho Bar', 1, catering, true,
		'Build-your-own Greek nachos for everyone: crispy pita chips with grilled onions, grilled jalapeños, feta, Freaky Greeky sauce, your choice of protein and Greeko de Gallo (tomato, cucumber, garlic and parsley).')
	returning base_item_id into b_nacho_bar;
	insert into items (base_item_id, name, price, status_id)
	values (b_nacho_bar, 'Greek Nacho Bar', 1050, 1)
	returning item_id into i_nacho_bar;

	-- per_person = false like the Greek Salad Tray: a side counted in people but not
	-- part of the headcount (the minimum and the bulk discount count mains only).
	insert into base_items (franchise_id, name, status_id, category_id, per_person, description)
	values (franchise, 'Greek Nacho Tray', 1, catering, false,
		'A side-size tray of our Greek Nacho Bar: pita chips, grilled onions and jalapeños, feta, Freaky Greeky sauce and Greeko de Gallo.')
	returning base_item_id into b_nacho_tray;
	insert into items (base_item_id, name, price, status_id)
	values (b_nacho_tray, 'Greek Nacho Tray', 349, 1)
	returning item_id into i_nacho_tray;

	insert into base_items (franchise_id, name, status_id, category_id, per_person, description)
	values (franchise, 'Sugar Cookie', 1, catering, false, 'A soft, classic sugar cookie.')
	returning base_item_id into b_sugar;
	insert into items (base_item_id, name, price, status_id)
	values (b_sugar, 'Sugar Cookie', 199, 1)
	returning item_id into i_sugar;

	insert into base_items (franchise_id, name, status_id, category_id, per_person, description)
	values (franchise, 'Strawberry Lemonade Jug', 1, catering, false, 'Each jug serves about 5 people.')
	returning base_item_id into b_strawberry;
	insert into items (base_item_id, name, price, status_id)
	values (b_strawberry, 'Strawberry Lemonade Jug', 1499, 1)
	returning item_id into i_strawberry;

	insert into base_items (franchise_id, name, status_id, category_id, per_person, description)
	values (franchise, 'Mango Pineapple Lemonade Jug', 1, catering, false, 'Each jug serves about 5 people.')
	returning base_item_id into b_mango;
	insert into items (base_item_id, name, price, status_id)
	values (b_mango, 'Mango Pineapple Lemonade Jug', 1499, 1)
	returning item_id into i_mango;

	-- Recipes --------------------------------------------------------------------------
	insert into item_components (item_id, component_id, servings_per_item, behavior_id) values
		(i_nacho_bar, 340, 12, null),          -- Pita Chips
		(i_nacho_bar, c_onion, 1, null),
		(i_nacho_bar, c_jalapeno, 1, null),
		(i_nacho_bar, c_greeko, 1.5, null),
		(i_nacho_bar, 345, 3, null),           -- Crumbled Feta, 1 oz servings
		(i_nacho_bar, c_freaky, 1, null),
		(i_nacho_tray, c_nacho_tray, 1, tray_behavior),
		(i_nacho_tray, 340, 6, null),
		(i_nacho_tray, c_onion, 0.5, null),
		(i_nacho_tray, c_jalapeno, 0.5, null),
		(i_nacho_tray, c_greeko, 0.75, null),
		(i_nacho_tray, 345, 1.5, null),
		(i_nacho_tray, c_freaky, 0.5, null),
		(i_sugar, c_sugar, 1, null),
		(i_strawberry, c_strawberry, 1, null),
		(i_mango, c_mango, 1, null);

	-- Gyro Bar: the Nacho Tray joins Trays, the Sugar Cookie joins Desserts --------------
	insert into rule_items (rule_id, item_id, upcharge_price) values
		(445, i_nacho_tray, 349),
		(477, i_sugar, 199);

	-- Extra toppings, once per bar (rules belong to one base item) ----------------------
	insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, sort_index)
	values (gyro_bar, 'Extra toppings', 0, null, 0, 80)
	returning rule_id into r_toppings_gyro;
	insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, sort_index)
	values (b_nacho_bar, 'Extra toppings', 0, null, 0, 80)
	returning rule_id into r_toppings_nacho;
	insert into rule_components (rule_id, component_id, upcharge_price, sort_index)
	select rule_id, component_id, upcharge, sort
	from unnest(array[r_toppings_gyro, r_toppings_nacho]) as rule_id
	cross join (values (c_greeko, 50, 0), (345, 75, 1)) as v(component_id, upcharge, sort);

	-- Nacho Bar's own rules: the Gyro Bar's minus spreads (Freaky Greeky comes on it)
	-- and Pita Chips (it is pita chips). Same options and prices, no Nacho Tray. --------
	insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, sort_index)
	values (b_nacho_bar, 'Trays', 0, 4, 0, 10) returning rule_id into r;
	insert into rule_items (rule_id, item_id, upcharge_price) values (r, 543, 210), (r, 542, 150);

	insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, sort_index)
	values (b_nacho_bar, 'Protein Choice', 1, 2, 2, 20) returning rule_id into r;
	insert into rule_components (rule_id, component_id, upcharge_price)
	values (r, 314, 0), (r, 313, 0), (r, 315, 0), (r, 338, 0);

	insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, sort_index)
	values (b_nacho_bar, 'Spinach Pie', 0, null, 0, 50) returning rule_id into r;
	insert into rule_items (rule_id, item_id, upcharge_price) values (r, 544, 299);

	insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, sort_index)
	values (b_nacho_bar, 'Desserts', 0, null, 0, 60) returning rule_id into r;
	insert into rule_items (rule_id, item_id, upcharge_price) values (r, 547, 249), (r, 741, 199), (r, i_sugar, 199);

	insert into item_rules (base_item_id, group_name, min_selection, max_selection, included_quantity, sort_index)
	values (b_nacho_bar, 'Beverages', 0, 1, 0, 70) returning rule_id into r;
	insert into rule_items (rule_id, item_id, upcharge_price) values (r, 545, 200);

	-- The catering form's tabs ---------------------------------------------------------
	update franchise_feature_config
	set config = config || jsonb_build_object('sections', jsonb_build_array(
		jsonb_build_object('key', 'gyro_bar', 'label', 'Gyro Bar', 'type', 'bar', 'base_item_id', gyro_bar),
		jsonb_build_object('key', 'nacho_bar', 'label', 'Greek Nacho Bar', 'type', 'bar', 'base_item_id', b_nacho_bar),
		jsonb_build_object(
			'key', 'extras',
			'label', 'Extras',
			'type', 'extras',
			-- Trays, pita chips, spinach pies, cookies, drinks.
			'items', jsonb_build_array(500, 499, b_nacho_tray, 503, 501, 645, b_sugar, 502, 506, b_strawberry, b_mango),
			'addon_rules', jsonb_build_array(
				jsonb_build_object('base_item_id', gyro_bar, 'rule_id', r_toppings_gyro),
				jsonb_build_object('base_item_id', b_nacho_bar, 'rule_id', r_toppings_nacho)
			),
			'serves', jsonb_build_object(i_strawberry::text, 5, i_mango::text, 5)
		)
	))
	where franchise_id = franchise and feature = 'catering';
end $$;

-- Bulk discount: any catering main counts toward the headcount, and the rate comes off
-- the whole cart. Untargeted makes it an order-level promo; calculatePromoDiscount sizes
-- an untargeted bulk promo by its per_person lines only.
update promotions
set name = 'Catering Bulk Discount',
	discount_target_type = null,
	discount_target_ids = null
where id = 47 and franchise_id = 15;
