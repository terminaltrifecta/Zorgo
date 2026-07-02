alter table events
  add column anonymous_id text,
  add column customer_id  bigint;

create index events_anonymous_id_idx on events (anonymous_id) where anonymous_id is not null;
create index events_customer_id_idx  on events (customer_id)  where customer_id  is not null;
