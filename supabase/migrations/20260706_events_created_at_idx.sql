-- Broad time-range queries (no device/franchise/name filter) had no usable index:
-- every existing events index leads with another column. This serves the common
-- "recent events, ordered by time" scan behind /events/query.
create index events_created_at_idx on events (created_at desc);
