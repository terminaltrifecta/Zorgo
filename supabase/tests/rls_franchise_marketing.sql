-- Test C (docs/authorization-audit.md §7): the two independent fixes.
--
-- 20260729000400 replaces franchise_marketing's tenant check, which compared
-- permissions.franchise_id to itself and so reduced to "does this user hold any
-- permissions row". 20260729000500 drops devices.location_id's NOT NULL, which
-- contradicted its own ON DELETE SET NULL foreign key and made deleteLocation()
-- fail with 23502 on any location that had a device.
--
-- Both are asserted against the pre-fix state first, so a test that would pass
-- vacuously fails here instead. Runs inside begin/rollback and leaves nothing
-- behind.
--
-- Run: paste into the SQL editor of the branch database, or
--   psql "$BRANCH_DB_URL" -f supabase/tests/rls_franchise_marketing.sql
-- Every row of the result must read pass = true.

begin;

create temp table tc(name text, got text, want text) on commit drop;

insert into auth.users (id, email) values
	('00000000-0000-4000-8000-000000000401', 'mkt-a@test.invalid');

insert into public.franchises (franchise_id, name) values
	(9401, 'Test Mkt-A'), (9402, 'Test Mkt-B');

insert into public.locations (location_id, name, franchise_id) values
	(9411, 'Mkt-A-1', 9401);

insert into public.franchise_marketing (franchise_id, personal_marketer) values
	(9401, false), (9402, false);

-- One principal, holding a row on 9401 only. Whether they reach 9402's marketing
-- row is the entire finding.
insert into public.permissions (user_id, franchise_id, role, location_ids) values
	('00000000-0000-4000-8000-000000000401', 9401, 'owner', null);

do $$
declare
	u uuid := '00000000-0000-4000-8000-000000000401';
	n int;
begin
	-- Pre-fix: the self-comparison lets one permissions row read both franchises.
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', u, 'role', 'authenticated')::text, true);
	select count(*) into n from public.franchise_marketing where franchise_id in (9401, 9402);
	perform set_config('role', 'none', true);
	insert into tc values ('pre-fix: reads both franchises', n::text, '2');

	perform set_config('role', 'authenticated', true);
	update public.franchise_marketing set personal_marketer = true where franchise_id = 9402;
	get diagnostics n = row_count;
	perform set_config('role', 'none', true);
	insert into tc values ('pre-fix: writes another franchise', n::text, '1');
end $$;

-- 20260729000400.
drop policy if exists "Users can manage their own marketing" on public.franchise_marketing;

create policy "Users can manage their own marketing" on public.franchise_marketing
	using (exists (
		select 1 from public.permissions
		where permissions.franchise_id = franchise_marketing.franchise_id
			and permissions.user_id = auth.uid()
	))
	with check (exists (
		select 1 from public.permissions
		where permissions.franchise_id = franchise_marketing.franchise_id
			and permissions.user_id = auth.uid()
	));

do $$
declare
	u uuid := '00000000-0000-4000-8000-000000000401';
	n int;
	verdict text;
begin
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', u, 'role', 'authenticated')::text, true);
	select count(*) into n from public.franchise_marketing where franchise_id in (9401, 9402);
	perform set_config('role', 'none', true);
	insert into tc values ('reads only its own franchise', n::text, '1');

	perform set_config('role', 'authenticated', true);
	update public.franchise_marketing set personal_marketer = true where franchise_id = 9401;
	get diagnostics n = row_count;
	perform set_config('role', 'none', true);
	insert into tc values ('writes its own franchise', n::text, '1');

	-- A denied update is filtered by USING and reports zero rows rather than
	-- raising, so the row count is the assertion.
	perform set_config('role', 'authenticated', true);
	update public.franchise_marketing set personal_marketer = true where franchise_id = 9402;
	get diagnostics n = row_count;
	perform set_config('role', 'none', true);
	insert into tc values ('cannot write another franchise', n::text, '0');

	-- WITH CHECK, which USING does not cover: inserting a row for a franchise the
	-- caller holds nothing on.
	perform set_config('role', 'authenticated', true);
	begin
		insert into public.franchise_marketing (franchise_id, personal_marketer) values (9402, true);
		verdict := 'allowed';
	exception
		when insufficient_privilege then verdict := 'denied';
		when unique_violation then verdict := 'denied-by-pk'; -- would mask the check
	end;
	perform set_config('role', 'none', true);
	insert into tc values ('cannot insert for another franchise', verdict, 'denied');

	-- anon has table grants here and the policy is FOR ALL to public, so it is
	-- subject to the same check with no auth.uid() to match.
	perform set_config('role', 'anon', true);
	perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
	select count(*) into n from public.franchise_marketing where franchise_id in (9401, 9402);
	perform set_config('role', 'none', true);
	insert into tc values ('anon reads nothing', n::text, '0');
end $$;

-- 20260729000500. The device must exist before the drop to prove the failure.
insert into public.device_types (device_type_name) values ('zorgo-mkt-test-type');

insert into public.devices (device_id, device_type, location_id, active, device_name)
select 9421, t.device_type_id, 9411, true, 'Mkt-A-1 POS'
from public.device_types t where t.device_type_name = 'zorgo-mkt-test-type';

do $$
declare
	verdict text;
begin
	begin
		delete from public.locations where location_id = 9411;
		verdict := 'deleted';
	exception when not_null_violation then verdict := '23502';
	end;
	insert into tc values ('pre-fix: deleting a location with a device', verdict, '23502');
end $$;

alter table public.devices alter column location_id drop not null;

do $$
declare
	verdict text;
	loc bigint;
begin
	begin
		delete from public.locations where location_id = 9411;
		verdict := 'deleted';
	exception when not_null_violation then verdict := '23502';
	end;
	insert into tc values ('deleting a location with a device', verdict, 'deleted');

	select location_id into loc from public.devices where device_id = 9421;
	insert into tc values ('the device survives, unassigned',
		coalesce(loc::text, 'null'), 'null');
end $$;

select name, got, want, got = want as pass from tc;

rollback;
