# Map renders leads and locations as separate, mutually-exclusive layers

A won lead for a multi-location franchise must not double-render once onboarded (e.g. a 4-location win showing both its original lead pin and 4 location pins). Considered merging leads and locations into one queryable view, but rejected it — they're different lifecycle stages (lead = prospect, location = operational) and forcing them into one shape would blur that.

Instead: add nullable `leads.franchise_id` (set only when a lead is actually converted into `franchises`/`locations` rows — done manually, out of scope for Sales-v3 tooling). The map queries two disjoint sets: `leads WHERE franchise_id IS NULL` (anything not yet converted, including leads sitting at `pipeline_stage = 'won'` but not yet onboarded) and `locations JOIN franchises` (everything already converted, however many locations it has grown to). No sync logic, no join table — a lead simply stops appearing the moment `franchise_id` is set.

This also requires `locations.lat`/`locations.lng` (nullable, additive migration — see Sales-v3 planning). Existing locations are left null and backfilled manually later; the map just won't show a marker for a location until it has coordinates.
