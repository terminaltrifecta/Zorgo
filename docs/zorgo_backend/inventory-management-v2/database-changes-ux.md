# Inventory Data and Database Plan

## Input assumptions; UX to be determined

This design specifies what data the inventory model needs, not when or how a user must provide it. Inventory observations may be recorded at any time and from any supported source. They do not have to occur on a fixed cadence, immediately before or after a supplier delivery, or as part of any particular UX flow. Reminder timing, prompts, photos, and other collection experiences will be designed separately.

The model consumes two independent timestamped data streams:

1. Supplier receipts record how much of an ingredient arrived, in a natural unit such as a case, kilogram, or liter. A supplier receipt is unrelated to a customer order.
2. Inventory observations record an estimate of quantity on hand at the observation timestamp. Supplier totals alone are insufficient to determine usage between observations.

An observation may happen near a supplier delivery because that could be convenient for a future UX, but the data model does not require that relationship. Usage intervals are constructed from any two usable observations for the same location and ingredient. Supplier receipts, logged wastage, and customer-order demand that occurred between those timestamps are then assigned to the interval by time.

Possible future collection mechanisms include estimating quantity from a photo and importing supplier receipts from invoices, purchase orders, or vendor APIs. These are data-source options rather than timing requirements.

## Existing, Automatic Data

The following is data we already have access to:

1. The table `orders` contains order ids, timestamps, customer_ids, pricing, and whether an order was for catering or not.
2. The table `order_items` contains the items in each of these orders (same item multiple times are different rows). Each row is indexed by `order_item_id`, and includes price and `lineage_code` (what that is is unclear to me)
3. The table `order_item_components` contains each element from `order_items` and enumerates the component modifications OR selections that that specific item had: modifications are deviations from the ordinary recipe for that item. Selections are for items like tacos, burritos, etc. where the customer selects e.g. a type of shell, a protein, and toppings. 
4. The tables `item_components` and `component_ingredients` express the amount of each component in each item, and the amount of each base ingredient in each component. It is likely best to have separate tables `live_item_components` and `live_component_ingredients` that are the updated versions, with retaining the two previous tables as original estimated or provided values. Incorporate uncertainties into the two live tables. 

## Database Additions

The deletion behavior below distinguishes historical evidence from derived current state. Historical evidence uses `ON DELETE RESTRICT` so that the observations needed to reproduce a posterior cannot disappear accidentally. Derived live-model rows use `ON DELETE CASCADE`: this only deletes those rows when their referenced location, item, component, or ingredient is itself deleted. It does not run or modify a Bayesian update when an ordinary parent row is updated.

Modify the existing `supplier_orders` table to contain the following fields:

```
supplier_order_id       primary key (existing)
location_id             foreign key -> locations(location_id) ON DELETE RESTRICT
supplier_id             nullable foreign key -> suppliers(id) ON DELETE SET NULL
ordered_at              timestamp with time zone
received_at             nullable timestamp with time zone
status
invoice_id              optional; no foreign key until an invoice parent table exists
source                   manual, invoice_import, vendor_api, photo, etc.
created_at              timestamp with time zone
updated_at              timestamp with time zone
```

Use the existing `supplier_order_items` table, modified to contain:

1. `supplier_order_item_id`: primary key (existing)
2. `supplier_order_id`: foreign key to `supplier_orders(supplier_order_id)` with `ON DELETE CASCADE`
3. `ingredient_id`: foreign key to `ingredients(id)` with `ON DELETE RESTRICT`
4. `ordered_quantity`
5. `ordered_unit`
6. `received_quantity`
7. `received_unit`

`location_id` is not duplicated on `supplier_order_items`; it is obtained from the parent `supplier_orders` row. Deleting a supplier order deletes its line items, but changing an order does not implicitly update them. Received supplier orders are historical evidence and must not be deleted; enforce that status-dependent rule in application logic or with a database trigger.

Add a table `inventory_observations`. An observation is an independent, timestamped quantity-on-hand measurement. It may be recorded at any time and is not required to reference a customer order, supplier order, or supplier delivery. The table has:

1. `inventory_observation_id`: primary key
2. `location_id`: foreign key to `locations(location_id)` with `ON DELETE RESTRICT`
3. `ingredient_id`: foreign key to `ingredients(id)` with `ON DELETE RESTRICT`
4. `observed_at`: timestamp with time zone
5. `quantity_on_hand`
6. `unit`
7. `confidence`: low, medium, or high
8. `source` (optional)
9. `created_at`: timestamp with time zone

Add a unique constraint on `inventory_observations(location_id, ingredient_id, observed_at)`.

Any future reminder or prompting strategy belongs to the UX layer. It may use posterior confidence, elapsed time, supplier activity, or other signals, but it must not become a database or algorithm requirement that observations occur at predetermined times.

### Ingredient units

Do not add `display_unit`, `canonical_unit`, or one global conversion factor to `ingredients`. Packaging and conversions can differ by location. Continue using the existing `location_ingredient_units` table, related through `location_ingredient_id` to `location_ingredients(location_ingredient_id)`.

Add `measurement_system` to `locations`. Its permitted values are `metric` and `imperial`. Existing locations default to `metric`; a new location explicitly confirms its preference during setup. Metric locations use `g`, `ml`, and `unit` as canonical units. Imperial locations use `oz`, `fl_oz`, and `unit`. The UI displays `ml` as `mL` and `fl_oz` as `fl oz`. Use the US customary conversions `1 oz = 28.349523125 g` and `1 fl_oz = 29.5735295625 ml`.

Each location-specific unit row should represent a natural display unit such as a case, bag, or head and contain:

1. `id`: the existing primary key
2. `location_ingredient_id`: foreign key to `location_ingredients(location_ingredient_id)` with `ON DELETE CASCADE`
3. `name`: the natural/display unit
4. `canonical_unit`: `g`, `ml`, or `unit` for metric locations; `oz`, `fl_oz`, or `unit` for imperial locations
5. `canonical_quantity_per_unit`: the number of canonical units in one display unit; must be positive
6. `is_default`
7. `source`
8. `created_at`
9. `updated_at`

The existing `grams_per_unit` field can remain temporarily as a compatibility cache while callers migrate to `canonical_unit` and `canonical_quantity_per_unit`. Existing grams-based rows at metric locations backfill to `g`. Existing grams-based rows at imperial locations backfill to `oz` by dividing by `28.349523125`. They cannot be inferred as volume measurements, so only newly classified volume rows should use `ml` or `fl_oz`. Keep the existing unique relationship between `location_ingredient_id` and `name`, and permit only one default unit for each location ingredient.

Changing a location's measurement system later requires a transactional conversion of its canonical quantities and all unit-bearing live posterior values. Means scale linearly and variances/covariances scale by the square of the conversion factor. Do not permit a location preference change that would leave incompatible canonical units behind.

A new `wastage` table for one-off events like a spoiled case of avocados, 12 lbs of chicken gone bad, etc (this is optional for locations to use):

1. `wastage_event_id`: primary key
2. `location_id`: foreign key to `locations(location_id)` with `ON DELETE RESTRICT`
3. `wasted_at`: timestamp with time zone
4. `description` (optional)
5. `ingredient_id`: foreign key to `ingredients(id)` with `ON DELETE RESTRICT`
6. `unit`
7. `amount_wasted` (approximate)

### Live relationship tables

`live_component_ingredients` has:

1. `component_ingredient_id`: primary key
2. `location_id`: foreign key to `locations(location_id)` with `ON DELETE CASCADE`
3. `component_id`: foreign key to `components(id)` with `ON DELETE CASCADE`
4. `ingredient_id`: foreign key to `ingredients(id)` with `ON DELETE CASCADE`
5. `posterior_mean_amount`
6. `posterior_variance`
7. `prior_mean_amount`
8. `prior_variance`
9. `unit`
10. `canonical_posterior_mean_amount` (can be auto-computed)
11. `canonical_posterior_variance` (can be auto-computed)
12. `observation_count` (total number of observations)
13. `last_updated_at`
14. `confidence`

The `unit` for each live component-ingredient coefficient is canonical for its location: `g`, `ml`, or `unit` for metric locations and `oz`, `fl_oz`, or `unit` for imperial locations.

Add a unique constraint on `live_component_ingredients(location_id, component_id, ingredient_id)`.

`live_item_components` has:

1. `item_component_id`: primary key
2. `location_id`: foreign key to `locations(location_id)` with `ON DELETE CASCADE`
3. `item_id`: foreign key to `items(item_id)` with `ON DELETE CASCADE`
4. `component_id`: foreign key to `components(id)` with `ON DELETE CASCADE`
5. `posterior_mean_amount`
6. `posterior_variance`
7. `prior_mean_amount`
8. `prior_variance`
9. `unit`
10. `canonical_posterior_mean_amount` (can be auto-computed)
11. `canonical_posterior_variance` (can be auto-computed)
12. `observation_count` (total number of observations)
13. `last_updated_at`
14. `confidence`

The current item-component model is dimensionless at this layer, so `live_item_components.unit` is `unit`.

Add a unique constraint on `live_item_components(location_id, item_id, component_id)`.

Both posteriors are location-specific. An absent relationship represents a structural zero for that location: its mathematical mean and variance are both zero, it is omitted from covariance inversions, and it is never updated. Do not populate a Cartesian product of zero-valued database rows.

### Component-ingredient covariance persistence

Retain the complete covariance matrix for every active ingredient row of `A`. Persisting only `live_component_ingredients.posterior_variance` would retain the diagonal but discard the cross-component covariance created by each joint Bayesian update. Subsequent sequential gains would then differ from the exact gains, and sequential updates would no longer be equivalent to a batch recomputation over the same evidence.

Add `live_component_ingredient_covariance_matrices` with:

1. `component_ingredient_covariance_matrix_id`: primary key
2. `location_id`: foreign key to `locations(location_id)` with `ON DELETE CASCADE`
3. `ingredient_id`: foreign key to `ingredients(id)` with `ON DELETE CASCADE`
4. `observation_count`
5. `last_updated_at`

Add a unique constraint on `live_component_ingredient_covariance_matrices(location_id, ingredient_id)`.

Add `live_component_ingredient_covariance_entries` with:

1. `component_ingredient_covariance_entry_id`: primary key
2. `component_ingredient_covariance_matrix_id`: foreign key to `live_component_ingredient_covariance_matrices(component_ingredient_covariance_matrix_id)` with `ON DELETE CASCADE`
3. `row_component_id`: foreign key to `components(id)` with `ON DELETE CASCADE`
4. `column_component_id`: foreign key to `components(id)` with `ON DELETE CASCADE`
5. `covariance`

The covariance is symmetric, so store only one triangle, including its diagonal. Enforce `row_component_id <= column_component_id` and add a unique constraint on `(component_ingredient_covariance_matrix_id, row_component_id, column_component_id)`. Reconstruct the mirrored entries when loading the matrix. Only components represented by non-structural-zero `live_component_ingredients` rows may appear in the matrix.

The diagonal covariance entries are the source of truth for the corresponding `live_component_ingredients.posterior_variance` values. Update posterior means, the complete covariance entries, diagonal variance caches, observation counts, and the inventory-update ledger in one database transaction. The covariance update must never be partially visible.

No analogous covariance-matrix table is required for `live_item_components` under the current algorithm because each `B[k,j]` coefficient is updated as a separate scalar Gaussian. Revisit that decision if `B` is later updated jointly.

### Inventory update ledger

Add `inventory_update_intervals` so that every inventory interval has one processing record and the same evidence cannot be applied once through the sequential path and again through a batch backfill:

1. `inventory_update_interval_id`: primary key
2. `location_id`: foreign key to `locations(location_id)` with `ON DELETE RESTRICT`
3. `interval_started_at`: timestamp with time zone
4. `interval_ended_at`: timestamp with time zone
5. `update_method`: batch or sequential
6. `status`: pending, processing, applied, skipped, or failed
7. `processed_at` (optional)
8. `failure_reason` (optional)
9. `created_at`
10. `updated_at`

Add a unique constraint on `inventory_update_intervals(location_id, interval_started_at, interval_ended_at)`. Claim and mark an interval in the same transaction as its posterior mean and full-covariance update. Once an interval has status `applied`, its method and boundaries are immutable.

Add `inventory_update_interval_observations` to record exactly which observations supplied an interval:

1. `inventory_update_interval_observation_id`: primary key
2. `inventory_update_interval_id`: foreign key to `inventory_update_intervals(inventory_update_interval_id)` with `ON DELETE CASCADE`
3. `inventory_observation_id`: foreign key to `inventory_observations(inventory_observation_id)` with `ON DELETE RESTRICT`
4. `boundary`: start or end

Add a unique constraint on `inventory_update_interval_observations(inventory_update_interval_id, inventory_observation_id)`.
