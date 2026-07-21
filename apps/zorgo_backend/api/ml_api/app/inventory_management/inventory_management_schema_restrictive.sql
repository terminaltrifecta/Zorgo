-- Inventory management v2: restrictive and destructive finalization
--
-- RUN inventory_management_schema_additive.sql FIRST.
--
-- This stage updates existing rows, adds defaults and nullability requirements,
-- validates checks and foreign keys, creates unique indexes, enables RLS, and
-- drops one redundant existing column. Review every preflight condition and
-- take a database backup before execution.

begin;

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: location measurement-system backfill and validation
--
-- DATA IMPACT: existing NULL preferences become metric.
-- ---------------------------------------------------------------------------

update public.locations
set measurement_system = 'metric'
where measurement_system is null;

alter table public.locations
    alter column measurement_system set default 'metric',
    alter column measurement_system set not null,
    add constraint locations_measurement_system_check
        check (measurement_system in ('metric', 'imperial'));

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: supplier-order backfill, defaults, and foreign keys
--
-- DATA IMPACT: missing timestamps are populated. Existing non-NULL foreign-key
-- values must reference valid parents. supplier_id becomes nullable so supplier
-- deletion can use ON DELETE SET NULL.
-- ---------------------------------------------------------------------------

update public.supplier_orders
set
    created_at = coalesce(created_at, now()),
    updated_at = coalesce(updated_at, now())
where created_at is null or updated_at is null;

alter table public.supplier_orders
    alter column created_at set default now(),
    alter column updated_at set default now(),
    alter column supplier_id drop not null,
    add constraint supplier_orders_inventory_v2_location_fkey
        foreign key (location_id)
        references public.locations(location_id)
        on delete restrict,
    add constraint supplier_orders_inventory_v2_supplier_fkey
        foreign key (supplier_id)
        references public.suppliers(id)
        on delete set null;

alter table public.supplier_order_items
    add constraint supplier_order_items_inventory_v2_order_fkey
        foreign key (supplier_order_id)
        references public.supplier_orders(supplier_order_id)
        on delete cascade,
    add constraint supplier_order_items_inventory_v2_ingredient_fkey
        foreign key (ingredient_id)
        references public.ingredients(id)
        on delete restrict,
    add constraint supplier_order_items_ordered_quantity_check
        check (ordered_quantity is null or ordered_quantity >= 0),
    add constraint supplier_order_items_received_quantity_check
        check (received_quantity is null or received_quantity >= 0);

-- ---------------------------------------------------------------------------
-- DESTRUCTIVE: remove redundant supplier-order-item location
--
-- DATA LOSS: this permanently removes supplier_order_items.location_id and all
-- values stored in it. Confirm location_id is derivable from supplier_orders
-- and no application/database object still depends on this column.
-- ---------------------------------------------------------------------------

alter table public.supplier_order_items
    drop column if exists location_id;

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: inventory-observation constraints
-- ---------------------------------------------------------------------------

alter table public.inventory_observations
    alter column location_id set not null,
    alter column ingredient_id set not null,
    alter column observed_at set not null,
    alter column quantity_on_hand set not null,
    alter column unit set not null,
    alter column confidence set not null,
    alter column created_at set default now(),
    alter column created_at set not null,
    add constraint inventory_observations_location_fkey
        foreign key (location_id)
        references public.locations(location_id)
        on delete restrict,
    add constraint inventory_observations_ingredient_fkey
        foreign key (ingredient_id)
        references public.ingredients(id)
        on delete restrict,
    add constraint inventory_observations_quantity_check
        check (quantity_on_hand >= 0),
    add constraint inventory_observations_confidence_check
        check (confidence in ('low', 'medium', 'high')),
    add constraint inventory_observations_location_ingredient_time_key
        unique (location_id, ingredient_id, observed_at);

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: wastage constraints
-- ---------------------------------------------------------------------------

alter table public.wastage
    alter column location_id set not null,
    alter column ingredient_id set not null,
    alter column wasted_at set not null,
    alter column unit set not null,
    alter column amount_wasted set not null,
    add constraint wastage_location_fkey
        foreign key (location_id)
        references public.locations(location_id)
        on delete restrict,
    add constraint wastage_ingredient_fkey
        foreign key (ingredient_id)
        references public.ingredients(id)
        on delete restrict,
    add constraint wastage_amount_check
        check (amount_wasted >= 0);

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: canonical-unit backfill and uniqueness
--
-- DATA IMPACT: existing grams-based rows become g for metric locations or oz
-- for imperial locations. Rows without grams_per_unit retain NULL canonical
-- fields because their physical dimension cannot be inferred.
-- ---------------------------------------------------------------------------

update public.location_ingredient_units as liu
set
    canonical_unit = case
        when liu.grams_per_unit is null then null
        when l.measurement_system = 'metric' then 'g'
        else 'oz'
    end,
    canonical_quantity_per_unit = case
        when liu.grams_per_unit is null then null
        when l.measurement_system = 'metric' then liu.grams_per_unit
        else liu.grams_per_unit / 28.349523125
    end,
    created_at = coalesce(liu.created_at, now()),
    updated_at = coalesce(liu.updated_at, now())
from public.location_ingredients as li
join public.locations as l
  on l.location_id = li.location_id
where li.location_ingredient_id = liu.location_ingredient_id
  and (
      liu.canonical_unit is null
      or liu.canonical_quantity_per_unit is null
      or liu.created_at is null
      or liu.updated_at is null
  );

alter table public.location_ingredient_units
    alter column created_at set default now(),
    alter column updated_at set default now(),
    add constraint location_ingredient_units_canonical_pair_check
        check (
            (canonical_unit is null and canonical_quantity_per_unit is null)
            or (
                canonical_unit in ('g', 'ml', 'oz', 'fl_oz', 'unit')
                and canonical_quantity_per_unit > 0
            )
        );

create unique index if not exists location_ingredient_units_parent_name_key
    on public.location_ingredient_units(location_ingredient_id, name);

create unique index if not exists location_ingredient_units_one_default_idx
    on public.location_ingredient_units(location_ingredient_id)
    where is_default = true;

-- Cross-table compatibility between a location's measurement_system and its
-- canonical unit rows must be validated by the application write path.

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: live component-to-ingredient relationship constraints (A)
-- ---------------------------------------------------------------------------

alter table public.live_component_ingredients
    alter column location_id set not null,
    alter column component_id set not null,
    alter column ingredient_id set not null,
    alter column posterior_mean_amount set not null,
    alter column posterior_variance set not null,
    alter column prior_mean_amount set not null,
    alter column prior_variance set not null,
    alter column unit set not null,
    alter column observation_count set default 0,
    alter column observation_count set not null,
    add constraint live_component_ingredients_location_fkey
        foreign key (location_id)
        references public.locations(location_id)
        on delete cascade,
    add constraint live_component_ingredients_component_fkey
        foreign key (component_id)
        references public.components(id)
        on delete cascade,
    add constraint live_component_ingredients_ingredient_fkey
        foreign key (ingredient_id)
        references public.ingredients(id)
        on delete cascade,
    add constraint live_component_ingredients_posterior_variance_check
        check (posterior_variance >= 0),
    add constraint live_component_ingredients_prior_variance_check
        check (prior_variance >= 0),
    add constraint live_component_ingredients_unit_check
        check (unit in ('g', 'ml', 'oz', 'fl_oz', 'unit')),
    add constraint live_component_ingredients_canonical_variance_check
        check (
            canonical_posterior_variance is null
            or canonical_posterior_variance >= 0
        ),
    add constraint live_component_ingredients_observation_count_check
        check (observation_count >= 0),
    add constraint live_component_ingredients_relationship_key
        unique (location_id, component_id, ingredient_id);

create unique index live_component_ingredients_covariance_lookup_key
    on public.live_component_ingredients(
        location_id,
        ingredient_id,
        component_id
    );

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: live item-to-component relationship constraints (B)
-- ---------------------------------------------------------------------------

alter table public.live_item_components
    alter column location_id set not null,
    alter column item_id set not null,
    alter column component_id set not null,
    alter column posterior_mean_amount set not null,
    alter column posterior_variance set not null,
    alter column prior_mean_amount set not null,
    alter column prior_variance set not null,
    alter column unit set default 'unit',
    alter column unit set not null,
    alter column observation_count set default 0,
    alter column observation_count set not null,
    add constraint live_item_components_location_fkey
        foreign key (location_id)
        references public.locations(location_id)
        on delete cascade,
    add constraint live_item_components_item_fkey
        foreign key (item_id)
        references public.items(item_id)
        on delete cascade,
    add constraint live_item_components_component_fkey
        foreign key (component_id)
        references public.components(id)
        on delete cascade,
    add constraint live_item_components_posterior_variance_check
        check (posterior_variance >= 0),
    add constraint live_item_components_prior_variance_check
        check (prior_variance >= 0),
    add constraint live_item_components_unit_check
        check (unit = 'unit'),
    add constraint live_item_components_canonical_variance_check
        check (
            canonical_posterior_variance is null
            or canonical_posterior_variance >= 0
        ),
    add constraint live_item_components_observation_count_check
        check (observation_count >= 0),
    add constraint live_item_components_relationship_key
        unique (location_id, item_id, component_id);

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: complete A covariance constraints
-- ---------------------------------------------------------------------------

alter table public.live_component_ingredient_covariance_matrices
    alter column location_id set not null,
    alter column ingredient_id set not null,
    alter column observation_count set default 0,
    alter column observation_count set not null,
    add constraint covariance_matrices_location_fkey
        foreign key (location_id)
        references public.locations(location_id)
        on delete cascade,
    add constraint covariance_matrices_ingredient_fkey
        foreign key (ingredient_id)
        references public.ingredients(id)
        on delete cascade,
    add constraint covariance_matrices_observation_count_check
        check (observation_count >= 0),
    add constraint live_component_ingredient_covariance_matrix_key
        unique (location_id, ingredient_id);

alter table public.live_component_ingredient_covariance_entries
    alter column component_ingredient_covariance_matrix_id set not null,
    alter column row_component_id set not null,
    alter column column_component_id set not null,
    alter column covariance set not null,
    add constraint covariance_entries_matrix_fkey
        foreign key (component_ingredient_covariance_matrix_id)
        references public.live_component_ingredient_covariance_matrices(
            component_ingredient_covariance_matrix_id
        )
        on delete cascade,
    add constraint covariance_entries_row_component_fkey
        foreign key (row_component_id)
        references public.components(id)
        on delete cascade,
    add constraint covariance_entries_column_component_fkey
        foreign key (column_component_id)
        references public.components(id)
        on delete cascade,
    add constraint covariance_entries_upper_triangle_check
        check (row_component_id <= column_component_id),
    add constraint covariance_entries_diagonal_nonnegative_check
        check (row_component_id <> column_component_id or covariance >= 0),
    add constraint covariance_entries_coordinate_key
        unique (
            component_ingredient_covariance_matrix_id,
            row_component_id,
            column_component_id
        );

-- The application must ensure covariance coordinates reference active
-- component-ingredient relationships belonging to the matrix's location and
-- ingredient.

-- ---------------------------------------------------------------------------
-- RESTRICTIVE: row-level security and policies
--
-- Authenticated clients may read location-scoped model state and create/update
-- observations or wastage. Only the service role (which bypasses RLS) mutates
-- posterior and covariance tables.
-- ---------------------------------------------------------------------------

alter table public.inventory_observations enable row level security;
alter table public.wastage enable row level security;
alter table public.live_component_ingredients enable row level security;
alter table public.live_item_components enable row level security;
alter table public.live_component_ingredient_covariance_matrices
    enable row level security;
alter table public.live_component_ingredient_covariance_entries
    enable row level security;

create policy "Location users can read inventory observations"
on public.inventory_observations
for select to authenticated
using (location_id = any(public.jwt_location_ids()));

create policy "Location users can create inventory observations"
on public.inventory_observations
for insert to authenticated
with check (location_id = any(public.jwt_location_ids()));

create policy "Location users can correct inventory observations"
on public.inventory_observations
for update to authenticated
using (location_id = any(public.jwt_location_ids()))
with check (location_id = any(public.jwt_location_ids()));

create policy "Location users can read wastage"
on public.wastage
for select to authenticated
using (location_id = any(public.jwt_location_ids()));

create policy "Location users can create wastage"
on public.wastage
for insert to authenticated
with check (location_id = any(public.jwt_location_ids()));

create policy "Location users can correct wastage"
on public.wastage
for update to authenticated
using (location_id = any(public.jwt_location_ids()))
with check (location_id = any(public.jwt_location_ids()));

create policy "Location users can read live component ingredients"
on public.live_component_ingredients
for select to authenticated
using (location_id = any(public.jwt_location_ids()));

create policy "Location users can read live item components"
on public.live_item_components
for select to authenticated
using (location_id = any(public.jwt_location_ids()));

create policy "Location users can read covariance matrices"
on public.live_component_ingredient_covariance_matrices
for select to authenticated
using (location_id = any(public.jwt_location_ids()));

create policy "Location users can read covariance entries"
on public.live_component_ingredient_covariance_entries
for select to authenticated
using (
    exists (
        select 1
        from public.live_component_ingredient_covariance_matrices m
        where m.component_ingredient_covariance_matrix_id =
            live_component_ingredient_covariance_entries
                .component_ingredient_covariance_matrix_id
          and m.location_id = any(public.jwt_location_ids())
    )
);

commit;

-- Live relationship rows and covariance diagonals are intentionally not
-- backfilled here: their prior variances and location activation scope must be
-- defined before initialization.
