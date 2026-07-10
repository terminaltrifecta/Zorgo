alter table health
  add column franchise_id bigint references franchises(franchise_id) on delete set null,
  add column location_id  bigint references locations(location_id)   on delete set null;

create index health_franchise_idx on health (franchise_id);
create index health_location_idx  on health (location_id);
