-- Portions: applying rules, selections, and removals to part of an item.
-- See docs/portions.md.
--
-- portion_geometry, portion_schemes, and items.portion_scheme_id were applied by
-- hand via the Supabase dashboard; they are restated here (idempotently) so this
-- file is the whole record of the feature.

do $$ begin
  create type portion_geometry as enum ('radial', 'grid', 'linear', 'count');
exception when duplicate_object then null; end $$;

create table if not exists portion_schemes (
  id            serial primary key,
  franchise_id  integer  not null references franchises(franchise_id) on delete cascade,
  geometry      portion_geometry not null,
  name          text     not null,
  min_divisions smallint not null default 1 check (min_divisions >= 1),
  max_divisions smallint not null check (max_divisions >= min_divisions and max_divisions <= 12),
  unique (franchise_id, name)
);

alter table items
  add column if not exists portion_scheme_id integer
  references portion_schemes(id) on update cascade on delete set null;

-- Not every rule can be split: toppings can, crust/size/sauce cannot. Default
-- false leaves every existing rule behaving exactly as it does today.
alter table item_rules
  add column if not exists is_portionable boolean not null default false;

-- "<index>/<divisions>", 1-indexed and positional. null = the whole item, which
-- is what every existing row already means, so nothing needs backfilling.
alter table order_item_selected_components add column if not exists portion text;
alter table order_item_selected_items      add column if not exists portion text;
alter table order_item_components          add column if not exists portion text;

-- Mirrors PortionSchema in packages/zorgo/universal/schemas.ts. Worth enforcing
-- in the database because this is the one column where bad data silently
-- mis-charges instead of erroring.
do $$
declare
  t text;
  c text;
begin
  foreach t in array array[
    'order_item_selected_components',
    'order_item_selected_items',
    'order_item_components'
  ] loop
    c := t || '_portion_format';
    if not exists (select 1 from pg_constraint where conname = c) then
      execute format($f$
        alter table %I add constraint %I check (
          portion is null or (
            portion ~ '^[1-9][0-9]?/[1-9][0-9]?$'
            and split_part(portion, '/', 1)::int <= split_part(portion, '/', 2)::int
          )
        )
      $f$, t, c);
    end if;
  end loop;
end $$;
