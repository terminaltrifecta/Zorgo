-- Sequence step 4 (docs/authorization-audit.md §6): one permissions row per
-- (user, franchise), with location_ids replacing the scalar location_id.
--
-- This is what makes per-franchise roles expressible. The old shape could not
-- hold them: reducePermissions took the last row per scope from a query with no
-- ORDER BY, so a user with rows on several franchises got an arbitrary one of
-- their roles applied to all of them. Invisible only because the two live roles
-- involved (owner, admin) both resolve to a wildcard.
--
-- Apply this one. 20260728_permissions_drop_location_id.sql is the merge-gated
-- half — it cannot go in until main stops serving routes/diagnostics.ts.

begin;

-- 1. The device principal: 26 rows from a provisioning flow that no longer
-- exists. Nothing writes them (device-auth.ts and the gateway never touch this
-- table — pairing goes through devices + device_locations), and every pair
-- naming a live device is reproduced exactly by device_locations ∪
-- devices.location_id. The remaining 6 belong to device-NNN@zorgotech.internal
-- auth users whose devices row is already gone.
delete from public.permissions where role = 'device';

-- 2. location_ids replaces location_id. NULL keeps its meaning: full franchise.
alter table public.permissions add column if not exists location_ids int[];

update public.permissions
set location_ids = array[location_id]
where location_id is not null;

-- 3. Collapse to one row per (user, franchise). A group containing any
-- full-franchise row is full-franchise, and the most privileged role wins —
-- collapsing must never silently narrow someone's access. 'admin' is not a
-- franchise role; permissions_scoped mapped it to owner at read time, so fold
-- that in here rather than carrying the mapping forward.
with grouped as (
	select
		user_id,
		franchise_id,
		min(id) as keep_id,
		bool_or(location_id is null) as full_franchise,
		array_agg(distinct location_id) filter (where location_id is not null) as locs,
		min(case role
			when 'admin' then 0 when 'owner' then 0
			when 'manager' then 1 when 'staff' then 2 else 3 end) as best_role
	from public.permissions
	where franchise_id is not null and portal_role is null
	group by user_id, franchise_id
)
update public.permissions p
set location_ids = case when g.full_franchise then null else g.locs end,
	role = case g.best_role
		when 0 then 'owner' when 1 then 'manager' when 2 then 'staff' else p.role end
from grouped g
where p.id = g.keep_id;

delete from public.permissions p
using (
	select user_id, franchise_id, min(id) as keep_id
	from public.permissions
	where franchise_id is not null and portal_role is null
	group by user_id, franchise_id
) g
where p.user_id = g.user_id
	and p.franchise_id = g.franchise_id
	and p.portal_role is null
	and p.id <> g.keep_id;

-- 4. Portal rows carry no franchise role. One holds role = '' today.
update public.permissions set role = null where portal_role is not null;

-- 5. The invariants the old shape could not state.
create unique index if not exists permissions_user_franchise_uniq
	on public.permissions (user_id, franchise_id)
	where franchise_id is not null and portal_role is null;

alter table public.permissions
	drop constraint if exists permissions_role_valid;
alter table public.permissions
	add constraint permissions_role_valid
	check (role is null or role in ('owner', 'manager', 'staff'));

-- 6. The functions that read the scalar column.

-- check_access exists in two overloads and neither is called by any policy or
-- any application code. The (uuid, uuid) one could never have worked —
-- franchise_id is bigint and location_id is int, so the comparisons are a type
-- error at runtime. Both go.
drop function if exists public.check_access(integer, integer);
drop function if exists public.check_access(uuid, uuid);

create or replace function public.is_franchise_owner(lookup_franchise_id bigint)
returns boolean
language sql
security definer
stable
as $$
	select exists (
		select 1 from public.permissions
		where user_id = auth.uid()
			and franchise_id = lookup_franchise_id
			and location_ids is null
			and role = 'owner'
	);
$$;

create or replace function public.is_authenticated(
	p_franchise_id bigint default null,
	p_location_id bigint default null
)
returns boolean
language plpgsql
stable
set search_path to 'public'
as $$
begin
	if auth.uid() is null then
		return false;
	end if;

	if p_location_id is not null then
		return exists (
			select 1
			from public.permissions p
			where p.user_id = auth.uid()
				and (
					p_location_id::int = any(p.location_ids)
					or (
						p.location_ids is null
						and p.franchise_id = (
							select l.franchise_id
							from public.locations l
							where l.location_id = p_location_id
						)
					)
				)
		);
	end if;

	if p_franchise_id is not null then
		return exists (
			select 1
			from public.permissions p
			where p.user_id = auth.uid()
				and p.franchise_id = p_franchise_id
		);
	end if;

	return false;
end;
$$;

-- 7. The two policies that read the scalar column directly.

drop policy if exists "device_settings_staff" on public.device_settings;
create policy "device_settings_staff" on public.device_settings
	for all
	using (
		exists (
			select 1
			from public.devices d
				join public.locations l on l.location_id = d.location_id
				join public.permissions p on p.user_id = auth.uid()
			where d.device_id = device_settings.device_id
				and (
					d.location_id::int = any(p.location_ids)
					or (p.location_ids is null and p.franchise_id = l.franchise_id)
				)
		)
	)
	with check (
		exists (
			select 1
			from public.devices d
				join public.locations l on l.location_id = d.location_id
				join public.permissions p on p.user_id = auth.uid()
			where d.device_id = device_settings.device_id
				and (
					d.location_id::int = any(p.location_ids)
					or (p.location_ids is null and p.franchise_id = l.franchise_id)
				)
		)
	);

drop policy if exists "location_tables: franchise managers write" on public.location_tables;
create policy "location_tables: franchise managers write" on public.location_tables
	for all
	using (
		exists (
			select 1 from public.permissions p
			where p.user_id = auth.uid()
				and p.location_ids is null
				and p.franchise_id = (
					select l.franchise_id from public.locations l
					where l.location_id = location_tables.location_id
				)
		)
	)
	with check (
		exists (
			select 1 from public.permissions p
			where p.user_id = auth.uid()
				and p.location_ids is null
				and p.franchise_id = (
					select l.franchise_id from public.locations l
					where l.location_id = location_tables.location_id
				)
		)
	);

-- 8. permissions_scoped existed only to fake this shape out of the old columns
-- (20260723_permissions_scope_shim.sql). The table has the shape now, so
-- resolveAccess reads permissions directly and the view has no job left.
drop view if exists public.permissions_scoped;

commit;
