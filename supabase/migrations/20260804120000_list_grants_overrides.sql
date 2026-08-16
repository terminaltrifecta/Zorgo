-- Adds `overrides` to list_grants. The roster groups by role, so a row's per-user
-- deltas are the only thing the role heading does not already say — without them the
-- page shows a "manager" who can refund identically to one who cannot.
--
-- Dropped rather than replaced: changing the OUT columns is not a signature Postgres
-- lets `create or replace` alter in place.

begin;

drop function if exists public.list_grants(bigint);

create or replace function public.list_grants(p_franchise_id bigint default null)
returns table (
	user_id uuid,
	email text,
	name text,
	avatar_url text,
	role text,
	portal_role text,
	location_ids int[],
	overrides jsonb,
	invited_at timestamptz,
	email_confirmed_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
	select p.user_id,
	       u.email::text,
	       u.raw_user_meta_data->>'full_name',
	       u.raw_user_meta_data->>'avatar_url',
	       p.role,
	       p.portal_role,
	       p.location_ids,
	       p.overrides,
	       u.invited_at,
	       u.email_confirmed_at
	from public.permissions p
	join auth.users u on u.id = p.user_id
	where case
		when p_franchise_id is null then p.portal_role is not null
		else p.franchise_id = p_franchise_id
	end
	order by u.email;
$$;

alter function public.list_grants(bigint) owner to postgres;

revoke all on function public.list_grants(bigint) from public, anon, authenticated;
grant execute on function public.list_grants(bigint) to service_role;

commit;
