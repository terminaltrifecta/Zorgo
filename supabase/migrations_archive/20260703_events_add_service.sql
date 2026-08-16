alter table events
  add column service text;

create index events_service_idx on events (service);
