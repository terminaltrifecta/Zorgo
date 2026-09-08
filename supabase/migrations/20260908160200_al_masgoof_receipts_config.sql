-- PROJ-13 — turn on Arabic receipts/kitchen tickets for Al Masgoof (franchise 17),
-- via the generic franchise_feature_config pattern (see
-- packages/zorgo/universal/franchiseFeatureConfigs.ts ReceiptsConfig), not a new
-- column on receipt_templates.
insert into franchise_feature_config (franchise_id, feature, config)
values (17, 'receipts', '{"languages": ["en", "ar"]}'::jsonb)
on conflict (franchise_id, feature) do update set config = excluded.config;
