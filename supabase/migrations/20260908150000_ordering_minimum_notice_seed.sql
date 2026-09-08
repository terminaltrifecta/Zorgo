-- Seeds the new "ordering" franchise_feature_config feature (minimum_notice_minutes)
-- for Maverick's (franchise 16, 60min) and Al Masgoof (franchise 17, 45min), per
-- PROJ-15. Neither franchise has any franchise_feature_config rows yet, so this is
-- a plain insert, not an upsert-over-existing-catering-row like Zestia's migrations.
--
-- NOT YET RUN — written alongside the "ordering" feature schema
-- (packages/zorgo/universal/franchiseFeatureConfigs.ts) and the @zorgo/next SDK
-- changes that read it, but application is deferred pending publishing the SDK
-- (see PROJ-15 findings). Apply this once main_service is deployed with the new
-- feature-config route support.
insert into franchise_feature_config (franchise_id, feature, config)
values
  (16, 'ordering', '{"minimum_notice_minutes": 60}'::jsonb),
  (17, 'ordering', '{"minimum_notice_minutes": 45}'::jsonb)
on conflict (franchise_id, feature) do update set config = excluded.config;
