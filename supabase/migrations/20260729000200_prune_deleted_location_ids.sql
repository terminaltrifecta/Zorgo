-- Restores what the reshape dropped (docs/authorization-audit.md §4).
--
-- permissions.location_id carried my_permissions_location_id_fkey → locations
-- on delete cascade: deleting a location deleted every permission row scoped to
-- it. An int[] cannot hold a foreign key, so after 20260729000000 dropped the
-- column nothing removes a deleted location's id from location_ids, and a
-- dangling id is a grant to a location that no longer exists.
--
-- Reproduces the old cascade exactly rather than approximating it. A row scoped
-- to several locations loses one element; a row scoped only to the deleted
-- location is deleted, because emptying its array would not narrow that grant —
-- it would widen it. Both NULL and '{}' mean full franchise to reducePermissions
-- (capabilities.ts:202, locationUtils.ts:100), so the last location disappearing
-- would silently promote a location-scoped manager to the whole franchise.
--
-- deleteLocation() is reachable from the dashboard (configure-location and
-- franchise-details/LocationModal), so this is a live path, not a theoretical
-- one. security definer because the pruning must not depend on whether the user
-- deleting the location can see the affected permission rows under RLS.

create or replace function public.prune_deleted_location_ids()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
	update public.permissions
	set location_ids = array_remove(location_ids, old.location_id)
	where old.location_id = any(location_ids);

	delete from public.permissions
	where location_ids is not null and cardinality(location_ids) = 0;

	return old;
end;
$$;

drop trigger if exists locations_prune_permission_scope on public.locations;
create trigger locations_prune_permission_scope
	after delete on public.locations
	for each row
	execute function public.prune_deleted_location_ids();
