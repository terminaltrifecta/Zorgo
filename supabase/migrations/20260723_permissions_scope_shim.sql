-- Shim so the capability system (ZOR-383/384) can read `permissions` in the new
-- scope/scope_info shape while the old columns stay authoritative for the 7 call
-- sites that still use them. ZOR-382 replaces this with real columns; drop the
-- view then.

alter table public.permissions add column if not exists overrides jsonb;

-- One full-franchise row (franchise 16) has role NULL. It is an owner row in
-- everything but name; without this the RLS change below leaves that franchise
-- with zero owners.
update public.permissions
set role = 'owner'
where location_id is null and franchise_id is not null
	and portal_role is null and (role is null or role = '');

-- security_invoker: the underlying table's RLS applies to the caller, so this
-- view grants no access the caller didn't already have.
create or replace view public.permissions_scoped
with (security_invoker = true) as
select
	id,
	user_id,
	case when portal_role is not null then 'portal'
	     when role in ('owner', 'manager', 'staff', 'admin') then 'franchise' end as scope,
	jsonb_strip_nulls(jsonb_build_object(
		'role', case when portal_role is not null then portal_role
		             when role = 'admin' then 'owner'
		             when role in ('owner', 'manager', 'staff') then role end,
		'franchise_ids', case when franchise_id is not null then jsonb_build_array(franchise_id) end,
		'location_ids', case when location_id is not null then jsonb_build_array(location_id) end
	)) || coalesce(overrides, '{}'::jsonb) as scope_info
from public.permissions;

grant select on public.permissions_scoped to authenticated, anon, service_role;

-- The old function inferred ownership from `location_id IS NULL`. Under the new
-- model that marks full-franchise access, which managers also get — so a manager
-- passed this check and could UPDATE their own row to role='owner'.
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
			and location_id is null
			and role in ('owner', 'admin')
	);
$$;

-- Nobody may hand themselves portal (Zorgo-internal) access via the franchise policy.
drop policy if exists "Franchise owners can manage permissions" on public.permissions;
create policy "Franchise owners can manage permissions" on public.permissions
	for all using (is_franchise_owner(franchise_id))
	with check (is_franchise_owner(franchise_id) and portal_role is null);
