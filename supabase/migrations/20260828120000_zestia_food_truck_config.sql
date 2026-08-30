-- ZOR-410 / ZOR-272 — move the food-truck price catalog into franchise_feature_config,
-- plus two catering-config fixes that were decided alongside it.
--
-- The catalog previously lived twice, as constants: apps/restaurants/zestia's
-- lib/foodTruck.ts and main_service's routes/contact/quote/pricing.ts. The two
-- agreed by hand, and the server matched add-ons by *display name*, so renaming an
-- add-on on the site priced it at $0 in the quote email with no error. Hence `key`
-- (wire) separate from `label` (display) below.
--
-- `packages` from lib/foodTruck.ts is deliberately NOT migrated: nothing renders it
-- (the page uses foodTruckBase only), so it is dead data, not missing data.

-- 1. preferred_time — the old site hardcoded CATERING_PREFERRED_TIME = "13:15:00"
--    because this key did not exist. It exists now; the site reads it and keeps no
--    fallback of its own.
update franchise_feature_config
set config = config || '{"preferred_time": "13:15:00"}'::jsonb
where franchise_id = 15 and feature = 'catering';

-- 2. food-truck quote inbox: was a personal address.
update franchise_feature_config
set config = jsonb_set(
    config,
    '{forms}',
    (
        select jsonb_agg(
            case when form->>'key' = 'food_truck'
                then form || '{"email": "foodtruck@gozestia.com"}'::jsonb
                else form
            end
        )
        from jsonb_array_elements(config->'forms') as form
    )
)
where franchise_id = 15 and feature = 'contact'
  and config->'forms' is not null;

-- 3. the catalog itself, seeded from lib/foodTruck.ts's values verbatim.
insert into franchise_feature_config (franchise_id, feature, config)
values (15, 'food_truck', '{
    "base_price_per_person_cents": 1600,
    "default_service_hours": 3,
    "additional_hour_rate_cents": 15000,
    "service_fee_percent": 15,
    "sales_tax_percent": 6,
    "minimum_booking_fee_cents": 200000,
    "date_hold_deposit_cents": 35000,
    "add_ons": [
        {
            "key": "greek_fries",
            "label": "Greek Fries",
            "description": "A side of golden french fries, topped with imported feta cheese, extra virgin olive oil, and oregano.",
            "price_per_person_cents": 200
        },
        {
            "key": "drink",
            "label": "Bottled Water or Soda",
            "description": "Gotta wash down your gyro! Choice of bottled water or one of our canned sodas.",
            "price_per_person_cents": 250
        },
        {
            "key": "hummus_pita_chips",
            "label": "Hummus + Side of Pita Chips",
            "description": "A side of golden crispy pita chips paired with creamy hummus.",
            "price_per_person_cents": 300
        },
        {
            "key": "greek_salad",
            "label": "Greek Salad",
            "description": "A side of our delicious Greek Salad made with Romaine lettuce, topped with Tomatoes, Red Onions, Chickpeas, Olives, Feta, and Greek Dressing.",
            "price_per_person_cents": 300
        },
        {
            "key": "bowls",
            "label": "Bowls",
            "description": "Rice Pilaf, topped with your choice of Lamb, Chicken or Falafel, Cabbage, Chickpeas, YCG, Tomato, Red Onions, Feta and Freaky Greeky (Spicy Mayo) sauce.",
            "price_per_person_cents": 300
        }
    ]
}'::jsonb)
on conflict (franchise_id, feature) do update set config = excluded.config;
