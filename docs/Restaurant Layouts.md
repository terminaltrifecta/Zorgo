# Restaurant Layout / Table Layout Guide

For each location, we want a profile on their seating options. For each table, we want to know:

- Where is it?
- How many people does it seat?
- How big is it? (for UI purposes)
- Is it reservable?

## Data input

This information should be inputted via `zorgo_site` through a very user friendly UI. The UI would show a grid of tables & their numbers. Clicking a table should select it, and when selected, a menu on the right side of the screen opens to give them the option to customize it. Moreover, when a table is selected, a plus button should render on the side of the table that is closest to the mouse position, which intelligently creates a new table in that direction (blocked if occupied).

The editor uses a snap-to-grid drag system with no external library. The canvas auto-expands as tables approach its edges. Changes are committed via an explicit save button — there is no auto-save.

Only managers/owners can edit layouts, exclusively via `zorgo_site`.

## Where it's used

For now, the tables are consumed via the `zorgo_pos`. When a restaurant has a table layout in our database, we will offer a tab in the bottom navbar called "Tables" which allows them to see which tables currently have an order and interact with the order info modal by clicking the table. Tables without an order should jump to the new order page, with the order object pre-cached with the correct table number.

Creating a new order from the bottom navbar (which is still present on the table view) will prompt the user to select a table when continuing past item entry only when "Require table for dine-in orders" is enabled and the order is marked as "Dine-in".

## Necessary infrastructure

- `location_tables` stores table information with a joint primary key on `(location_id, table_number)`
- `LocationTable` interface in `universal/interfaces.ts` — stores position and size as abstract grid units (not pixels), capacity, shape (`rect` or `round`), an optional display label, and a `reservable` flag. The `available` flag is runtime-only and never persisted
- `TableStore` in `universal/store/` handles fetching layouts, saving them (zorgo_site), and subscribing to real-time order status to keep `available` accurate
- Shared renderers live in `universal/components/` (web) and `native/components/` (React Native) so the same layout logic is not reimplemented per app
- `orders` table gets a new nullable `table_number` column

### On `reservable`

Bars and counters have a seat count and a table number but are fundamentally distinct from bookable tables. Setting `reservable: false` marks them as such — they render with a diagonal stripe pattern and are visually grayed out. Whether staff can still assign an order to a non-reservable table is a future decision.

## Canvas behavior

The canvas auto-sizes to the bounding box of its tables. No padding is hardcoded into the renderer — the parent provides it. When content may exceed the screen, the parent caps the container and enables scrolling.

## Future uses

- Initial propagation of restaurant layout can be implemented with AI via a photo of a floor plan
- Table reservations from a `website-core` module
- Managing a queue for tables + party size → wait time estimation from the table view
- Queue entries and reservations both provide phone number, meaning a `customer_id` can be linked and therefore we can provide Zorgo personalized recommendations
- Multi-floor layouts / different sections (deferred from v1)
