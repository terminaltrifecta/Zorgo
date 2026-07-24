-- Fold the legacy single catering `notification_email` into the new
-- `notification_emails` array ({ email, location_id }). location_id null = all locations.
-- The CateringConfig schema tolerates un-migrated rows via a read-time preprocess,
-- so this can run anytime; once applied, that preprocess can be removed.
update franchise_feature_config
set config =
  (config - 'notification_email')
  || jsonb_build_object(
       'notification_emails',
       jsonb_build_array(
         jsonb_build_object('email', config->'notification_email', 'location_id', null)
       )
     )
where feature = 'catering'
  and config ? 'notification_email'
  and not (config ? 'notification_emails');
