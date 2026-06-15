create table public.component_quantity_behaviors (
  id             integer generated always as identity not null,
  minimum        decimal  null,
  maximum        decimal  null,
  rounding_amount decimal null default 1,
  rounding       text null default 'normal',
  constraint component_quantity_behaviors_pkey primary key (id),
  constraint component_quantity_behaviors_rounding_check check (rounding in ('up', 'down', 'normal'))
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
