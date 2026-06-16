create table if not exists franchise_feature_config (
  id integer generated always as identity primary key,
  franchise_id integer not null references franchises(franchise_id) on delete cascade,
  feature text not null,
  config jsonb not null default '{}',
  unique (franchise_id, feature)
);

drop table if exists franchise_catering_config;
drop table if exists franchise_delivery_config;
drop table if exists franchise_catering_bulk_discounting;
