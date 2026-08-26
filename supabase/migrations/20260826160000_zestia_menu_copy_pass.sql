-- ZOR-404: menu copy pass for franchise 15 (Zestia) — MN-04 typos, MN-05 sentence case.
--
-- Scope: base_items.description for the 31 live regular items (categories 227-230), Greek
-- Fries (505, a real priced Sides item that was missing a description entirely), and the
-- catering items in 231 that are real menu rows. Category 232 is untouched — 20260826150000
-- already queues it for a hard delete.
--
-- MN-04: three typos, not two. "chocie"/"compliment" were the ones named in the ticket;
-- "eights" (Pita Chips, 338) turned up doing the "read the rest" pass it also asked for.
--
-- MN-05: gyros and bowls read as Title Case ingredient lists. Rewritten hook-first, sentence
-- case, matching the register the Sides and Sharables copy already had right ("If Greek
-- Fries and Pita Chips had a baby...", "Curious to try our sauces?"). Most of Sides,
-- catering, and Sweets already matched that voice — left alone except for the typos above
-- and a couple of stray Title Case ingredient names inside otherwise-fine sentences.
--
-- Follow-up on the same pass: of the 231 rows with no description, four (Beverages,
-- Chocolate Chip Cookie, Pita Chips, Pure Leaf Iced Tea) are real Gyro Bar addon
-- selections and get one now. The fifth, Greek Taco Bar (504), isn't a real menu item —
-- zero variants, zero order/rule/item references anywhere (confirmed before deleting,
-- same diligence as 20260826150000's category-232 delete) — so it's dropped outright
-- rather than given copy.
--
-- NEEDS A MARKETING/COPY REVIEW PASS. This wording is agent-written, not brand-approved.
-- Apply this migration, run a prebuild so it lands in lib/generated/menu.ts, and have
-- marketing (or another agent pass) review the live site before treating this copy as
-- final. Em dashes were deliberately avoided in every description below; a later pass
-- reintroducing them should be treated as a regression against that same review, not
-- a style nit.

-- Gyros and Wraps (227)
update base_items set description = 'Slow-roasted lamb piled into fresh-pressed pita with tomatoes, onions, and tzatziki, served with a side of french fries.' where franchise_id = 15 and base_item_id = 316; -- Americano
update base_items set description = 'Your choice of protein topped with spicy feta, feta cheese, and romaine, finished with extra virgin olive oil and oregano, served with a side of french fries.' where franchise_id = 15 and base_item_id = 319; -- Betta' With Feta
update base_items set description = 'Start with fresh-pressed pita, then build it your way with the items and toppings you choose.' where franchise_id = 15 and base_item_id = 322; -- Build Your Own Gyro
update base_items set description = 'Grilled chicken in fresh-pressed pita with tomatoes, onions, and tzatziki, served with a side of french fries.' where franchise_id = 15 and base_item_id = 317; -- Kota
update base_items set description = 'Your choice of protein with garlic spread, feta cheese, romaine, cabbage, tomatoes, and Greek dressing, served with a side of french fries.' where franchise_id = 15 and base_item_id = 320; -- The Apolla
update base_items set description = 'Fresh-pressed pita loaded with feta cheese, romaine, beets, cabbage, tomatoes, hummus, and Greek dressing, served with a side of french fries.' where franchise_id = 15 and base_item_id = 321; -- The Edgy Veggie
update base_items set description = 'Fire-roasted pork belly in fresh-pressed pita with tomatoes, onions, and tzatziki, served with a side of french fries.' where franchise_id = 15 and base_item_id = 318; -- The Real Greek

-- Bowls and Salads (228)
update base_items set description = 'Start with rice pilaf or a power grain base of brown rice, lentils, and quinoa, then pick your toppings and protein.' where franchise_id = 15 and base_item_id = 330; -- Build Your Own Bowl
update base_items set description = 'Start with a romaine base, then pick your toppings, protein, and dressing.' where franchise_id = 15 and base_item_id = 331; -- Build Your Own Salad
update base_items set description = 'Chicken over a power grain base with beets, cabbage, red onions, feta, tomato, and hummus, finished with Greek dressing.' where franchise_id = 15 and base_item_id = 328; -- Cabbage Patch Bowl
update base_items set description = 'Gyro over rice pilaf with grilled onions, cabbage, grilled jalapeños, and Greeko de Gallo (our tomato-cucumber salad), topped with feta, garlic, and Freaky Greeky spicy mayo.' where franchise_id = 15 and base_item_id = 327; -- Freaky Greeky Bowl
update base_items set description = 'Pita chips loaded with grilled onions, feta cheese, grilled jalapeños, and Greeko de Gallo, finished with Freaky Greeky spicy mayo.' where franchise_id = 15 and base_item_id = 326; -- Greek Nachos
update base_items set description = 'Chicken over rice pilaf and romaine with Greeko de Gallo, tzatziki, chickpeas, Greek yogurt ranch, and feta cheese.' where franchise_id = 15 and base_item_id = 329; -- Greek Ranch Chicken Bowl
update base_items set description = 'A french fry base loaded with your choice of toppings and protein.' where franchise_id = 15 and base_item_id = 325; -- Loaded Fry Bowl
update base_items set description = 'Pork belly over rice pilaf with garlic tomato peas, grilled onions, Greeko de Gallo, Florina, and tzatziki.' where franchise_id = 15 and base_item_id = 324; -- Pork Belly Bowl
update base_items set description = 'Romaine with cucumbers, tomatoes, red onion, kalamata olives, beets, pepperoncini, feta cheese, and your choice of protein.' where franchise_id = 15 and base_item_id = 323; -- The Greek Salad

-- Sides and Sharables (229)
update base_items set description = 'Classic, crispy, golden, and crunchy: the perfect complement to a gyro.' where franchise_id = 15 and base_item_id = 335; -- French Fries (compliment -> complement)
update base_items set description = 'A delicious twist on our pita bread: fried pita cut into eighths, perfect for dipping in one of our spreads.' where franchise_id = 15 and base_item_id = 338; -- Pita Chips (eights -> eighths)
update base_items set description = 'Golden french fries topped with feta cheese, olive oil, and oregano, our Greek spin on the classic side.' where franchise_id = 15 and base_item_id = 505; -- Greek Fries (was missing a description entirely)
update base_items set description = 'Can you handle our ultimate snack? Golden pita chips covered in feta cheese, olive oil, and oregano, with a choice of two spreads. Options include hummus, garlic, spicy feta, and tzatziki.' where franchise_id = 15 and base_item_id = 341; -- Greek Pita Chips with Spread (chocie -> choice)
update base_items set description = 'Perfect for those who love dipping: our classic golden pita chips with a spread of your choice. Options include hummus, garlic, tzatziki, or spicy feta.' where franchise_id = 15 and base_item_id = 339; -- Pita Chips with Spread
update base_items set description = 'A quarter-pound of your choice: grilled chicken breast, dark meat chicken, shaved gyro, flame-grilled pork, or falafel.' where franchise_id = 15 and base_item_id = 334; -- Side of Protein
update base_items set description = 'Freshly cooked golden rice pilaf or our hearty power grain (brown rice, lentils, and quinoa with mixed-in spices).' where franchise_id = 15 and base_item_id = 337; -- Side of Rice
update base_items set description = 'Fresh-pressed pita, made in-house daily. Gluten-free and keto options available.' where franchise_id = 15 and base_item_id = 333; -- Side Pita
update base_items set description = 'A mini Greek salad: romaine, cucumbers, tomatoes, red onion, kalamata olives, beets, and feta cheese.' where franchise_id = 15 and base_item_id = 342; -- Side Salad
update base_items set description = 'Creamy, comforting, and made in-house: our chicken lemon rice soup.' where franchise_id = 15 and base_item_id = 332; -- Chicken Lemon Rice Soup (hidden from site, kept in sync anyway)

-- Catering Items (231)
update base_items set description = 'Your favorite salad, large enough to share with the team. Includes Greek dressing.' where franchise_id = 15 and base_item_id = 500; -- Greek Salad Tray
update base_items set description = 'A delicious, golden bed of rice pilaf.' where franchise_id = 15 and base_item_id = 499; -- Rice Pilaf Tray
update base_items set description = 'A selection of bottled and canned beverages for your group.' where franchise_id = 15 and base_item_id = 502; -- Beverages
update base_items set description = 'Warm, chewy, and always a crowd favorite: a chocolate chip cookie for every guest.' where franchise_id = 15 and base_item_id = 645; -- Chocolate Chip Cookie
update base_items set description = 'Golden pita chips, fried and cut into eighths, perfect for sharing and dipping in your favorite spread.' where franchise_id = 15 and base_item_id = 503; -- Pita Chips
update base_items set description = 'Pure Leaf real-brewed iced tea, chilled and ready to serve.' where franchise_id = 15 and base_item_id = 506; -- Pure Leaf Iced Tea

-- Greek Taco Bar (504) isn't a real menu item — zero variants, zero references in items,
-- order_items, item_rules, or rule_items. Delete rather than write copy for it.
delete from base_items where franchise_id = 15 and base_item_id = 504;
