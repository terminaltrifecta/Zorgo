-- Redesign component_quantity_behaviors from scratch.
-- The original table (minimum, maximum, rounding_amount, rounding) was never
-- populated and the schema was under-defined. The new schema expresses
-- non-linear component scaling as a step function:
--
--   quantity = starting_amount + floor((headcount - headcount_threshold) / step_interval) * step_size
--
-- clamped to `maximum` when set. headcount is the quantity of the per_person
-- order item, not a global guest count.

drop table if exists public.component_quantity_behaviors cascade;

create table public.component_quantity_behaviors (
  id                  integer  generated always as identity primary key,
  headcount_threshold integer  not null default 0,
  starting_amount     decimal  not null default 0,
  step_size           decimal  not null,
  step_interval       integer  not null default 1,
  maximum             decimal  null
);

alter table public.item_components
  add column if not exists behavior_id integer null,
  add constraint fk_item_components_behavior_id
    foreign key (behavior_id) references public.component_quantity_behaviors (id)
    on update cascade on delete set null;

alter table public.rule_components
  add column if not exists behavior_id integer null,
  add constraint fk_rule_components_behavior_id
    foreign key (behavior_id) references public.component_quantity_behaviors (id)
    on update cascade on delete set null;

alter table public.rule_items
  add column if not exists behavior_id integer null,
  add constraint fk_rule_items_behavior_id
    foreign key (behavior_id) references public.component_quantity_behaviors (id)
    on update cascade on delete set null;
