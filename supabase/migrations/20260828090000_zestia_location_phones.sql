-- ZOR-407 (B1). `locations.phone` is NULL for all three Zestia locations, so
-- LocationCard drops its phone row and the ported Locations/Contact pages would
-- ship without a number — a regression against gozestia.com, whose Locations page
-- hardcoded these three in the page component.
--
-- Fix the data rather than the site: `phone` is display-only ("as staff typed it",
-- interfaces.ts), and the format below matches what the old site rendered.
update locations set phone = '(586) 248-4999' where location_id = 21;  -- Warren
update locations set phone = '(313) 998-2100' where location_id = 22;  -- Grosse Pointe
update locations set phone = '(586) 315-3090' where location_id = 23;  -- Clinton Township
