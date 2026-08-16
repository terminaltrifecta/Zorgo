-- Mixed-role dev fixture — the account the per-franchise work has never had.
--
-- docs/authorization-audit.md §6 step 5: zero production users hold different
-- roles on different franchises, so the flat `ztechRole` and the `franchises` map
-- agree on every real row and no live request can tell the two implementations
-- apart. `mixed@zorgo.test` below is the one that can — owner at franchise 9001,
-- staff at 9002 — which is the only way `MAP_AUTHORITATIVE` means anything
-- outside a unit test.
--
-- UNLIKE supabase/tests/*.sql this COMMITS. It exists to leave rows behind so you
-- can actually log into zorgo_site as these users. Run it against the preview
-- branch (with_data: false, so it starts empty), never against production — the
-- passwords are in this file.
--
-- Run: paste into the branch database's SQL editor, or
--   psql "$BRANCH_DB_URL" -f supabase/seeds/mixed_role_dev.sql
--
-- To log in as these users: zorgo_site is Google-only, and Google authenticates a
-- Google account, so it can never make you mixed@zorgo.test. app/auth/login has a
-- password form that renders only when the app is not pointed at the production
-- project. If it is not showing, your NEXT_PUBLIC_SUPABASE_URL has not taken.
--
-- Re-running is safe: every user, franchise and location below is deleted first.

begin;

-- ── Identity ────────────────────────────────────────────────────────────────
-- Two traps here, both found by running this rather than reading it:
--
-- 1. Supabase needs an auth.identities row alongside auth.users, with
--    `provider_id` equal to the user id, or password login fails while the user
--    visibly exists.
-- 2. confirmation_token, recovery_token, email_change_token_new and email_change
--    are nullable with NO default, and GoTrue scans them into non-nullable Go
--    strings. Leave them NULL and every login returns 500 "Database error
--    querying schema" — which reads like the database is down, not like a bad
--    row. They must be ''. The other token columns already default to ''.

do $$
declare
	u record;
	pw text := 'zorgo-dev-password';
begin
	for u in
		select * from (values
			('00000000-0000-4000-9000-000000000001'::uuid, 'mixed@zorgo.test'),
			('00000000-0000-4000-9000-000000000002'::uuid, 'scoped@zorgo.test'),
			('00000000-0000-4000-9000-000000000003'::uuid, 'ownerb@zorgo.test'),
			('00000000-0000-4000-9000-000000000004'::uuid, 'staffa@zorgo.test'),
			('00000000-0000-4000-9000-000000000005'::uuid, 'devadmin@zorgo.test')
		) as t(id, email)
	loop
		delete from auth.users where id = u.id;

		insert into auth.users (
			instance_id, id, aud, role, email, encrypted_password,
			email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
			created_at, updated_at,
			confirmation_token, recovery_token, email_change_token_new, email_change
		) values (
			'00000000-0000-0000-0000-000000000000', u.id, 'authenticated',
			'authenticated', u.email, extensions.crypt(pw, extensions.gen_salt('bf')),
			now(), '{"provider":"email","providers":["email"]}'::jsonb,
			jsonb_build_object('full_name', split_part(u.email, '@', 1)),
			now(), now(),
			'', '', '', ''
		);

		insert into auth.identities (
			provider_id, user_id, identity_data, provider,
			last_sign_in_at, created_at, updated_at
		) values (
			u.id::text, u.id,
			jsonb_build_object('sub', u.id::text, 'email', u.email),
			'email', now(), now(), now()
		);
	end loop;
end $$;

-- ── Tenants ─────────────────────────────────────────────────────────────────

delete from public.locations  where franchise_id in (9001, 9002);
delete from public.franchises where franchise_id in (9001, 9002);

insert into public.franchises (franchise_id, name) values
	(9001, 'Dev Franchise A'),
	(9002, 'Dev Franchise B');

insert into public.locations (location_id, name, franchise_id, address) values
	(9101, 'A — Main St',   9001, '1 Main St'),
	(9102, 'A — Second Av', 9001, '2 Second Av'),
	(9201, 'B — Third Rd',  9002, '3 Third Rd');

-- ── Grants ──────────────────────────────────────────────────────────────────
-- One row per (user, franchise) — the shape 20260728230000 reshaped the table
-- into. `location_ids` null means the whole franchise.

delete from public.permissions
 where user_id in (
	'00000000-0000-4000-9000-000000000001',
	'00000000-0000-4000-9000-000000000002',
	'00000000-0000-4000-9000-000000000003',
	'00000000-0000-4000-9000-000000000004',
	'00000000-0000-4000-9000-000000000005'
 );

insert into public.permissions (user_id, franchise_id, role, location_ids, overrides) values
	-- The point of the file. Two rows, two roles, one user.
	('00000000-0000-4000-9000-000000000001', 9001, 'owner',   null,         null),
	('00000000-0000-4000-9000-000000000001', 9002, 'staff',   null,         null),

	-- Location-scoped manager: exercises location_ids, which exactly one
	-- production account exercises today (§8, the dry-run entry).
	('00000000-0000-4000-9000-000000000002', 9001, 'manager', array[9101],  null),

	-- Controls: uniform single-franchise users, so a failure can be read as
	-- "the map is wrong" rather than "something else moved".
	('00000000-0000-4000-9000-000000000003', 9002, 'owner',   null,         null),
	('00000000-0000-4000-9000-000000000004', 9001, 'staff',   null,
		-- A grant override, so the overrides path is covered by something other
		-- than null. staff never holds catering.confirm by role.
		'{"grant": ["catering.confirm"]}'::jsonb);

-- Portal admin: no franchise row at all, which is the whole test. Everything
-- else here is answered by a franchise id, so this is the one account that
-- proves the wildcard path rather than the map.
insert into public.permissions (user_id, franchise_id, role, portal_role, location_ids, overrides)
values ('00000000-0000-4000-9000-000000000005', null, null, 'admin', null, null);

commit;

-- ── What you just created ───────────────────────────────────────────────────
-- Every row is a case worth checking through the running stack. `expected`
-- states what can(auth, capability, franchiseId) must answer once the token
-- carries the franchises map.

select
	u.email,
	p.franchise_id,
	p.role,
	p.location_ids,
	p.overrides,
	case
		when p.portal_role = 'admin' then 'every capability, at every franchise'
		when p.role = 'owner'   then 'orders.refund + catering.confirm: ALLOW'
		when p.role = 'manager' then 'orders.refund + catering.confirm: ALLOW, only at location 9101'
		when p.overrides ? 'grant' then 'orders.refund: DENY, catering.confirm: ALLOW (override)'
		else 'orders.refund + catering.confirm: DENY'
	end as expected
from public.permissions p
join auth.users u on u.id = p.user_id
where p.franchise_id in (9001, 9002) or p.portal_role = 'admin'
order by u.email, p.franchise_id;
