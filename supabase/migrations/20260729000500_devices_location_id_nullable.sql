-- docs/authorization-audit.md §7. devices.location_id is NOT NULL while
-- devices_location_id_fkey is ON DELETE SET NULL, so the two contradict each
-- other: deleting a location that still has devices raises 23502 and
-- deleteLocation() — reachable from the dashboard — cannot succeed on any
-- location that has ever been paired with a device.
--
-- Dropping NOT NULL rather than making the FK cascade, for two reasons. It is
-- what the FK already declares the intent to be, and the readers already assume
-- it: main_service/src/routes/devices.ts:19 and dev_portal's devices page both
-- type the column `number | null`, and the POS/KDS hooks all guard with
-- `if (!device?.location_id) return`. Cascading would instead delete the
-- registration rows for physical hardware.
--
-- A device orphaned this way cannot mint a token: gateway/src/routes/auth.ts
-- looks the location up before signing and throws 403 when it is missing, so the
-- unpaired device fails closed rather than authenticating without a scope.

alter table public.devices alter column location_id drop not null;
