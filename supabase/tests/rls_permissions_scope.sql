-- Test B (docs/authorization-audit.md §8): the DDL half of sequence step 4.
--
-- 20260728230000_permissions_per_franchise.sql rewrote two functions
-- (is_authenticated, is_franchise_owner) and two policies (device_settings_staff,
-- "location_tables: franchise managers write") to read permissions.location_ids
-- instead of the scalar location_id. The data transform was dry-run against
-- production; these rewrites were never exercised, because the branch database is
-- with_data: false and policies only mean something under a real role.
--
-- Seeds three principals, impersonates each with `set local role authenticated`
-- plus a forged sub claim, and asserts what every affected policy grants and
-- denies. Everything runs inside begin/rollback: it leaves no rows behind and is
-- safe to run against any database that has the reshape applied.
--
-- Run: paste into the SQL editor of the branch database, or
--   psql "$BRANCH_DB_URL" -f supabase/tests/rls_permissions_scope.sql
-- Every row of the result must read pass = true.

begin;

create temp table tb(name text, got text, want text) on commit drop;

-- Fixtures. Two franchises, two locations under the first, one under the second.
insert into auth.users (id, email) values
	('00000000-0000-4000-8000-000000000001', 'owner-a@test.invalid'),
	('00000000-0000-4000-8000-000000000002', 'mgr-a@test.invalid'),
	('00000000-0000-4000-8000-000000000003', 'staff-b@test.invalid'),
	('00000000-0000-4000-8000-000000000004', 'grantee@test.invalid');

insert into public.franchises (franchise_id, name) values
	(9001, 'Test F-A'), (9002, 'Test F-B');

insert into public.locations (location_id, name, franchise_id) values
	(9101, 'A-1', 9001), (9102, 'A-2', 9001), (9201, 'B-1', 9002);

insert into public.device_types (device_type_name) values ('zorgo-test-type');

insert into public.devices (device_id, device_type, location_id, active, device_name)
select v.device_id, t.device_type_id, v.location_id, true, v.device_name
from (values (9301, 9101, 'A-1 POS'), (9302, 9102, 'A-2 POS'), (9303, 9201, 'B-1 POS'))
	as v(device_id, location_id, device_name),
	(select device_type_id from public.device_types where device_type_name = 'zorgo-test-type') t;

insert into public.device_settings (device_id) values (9301), (9302), (9303);

insert into public.location_tables (location_id, table_number, capacity, shape, x, y, w, h) values
	(9101, 1, 4, 'rect', 0, 0, 1, 1),
	(9201, 1, 4, 'rect', 0, 0, 1, 1);

insert into public.franchise_feature_config (franchise_id, feature) values
	(9001, 'catering'), (9002, 'catering');

-- The three principals the reshape has to keep apart: a full-franchise owner, a
-- location-scoped manager on the same franchise, and a user on the other one.
insert into public.permissions (user_id, franchise_id, role, location_ids) values
	('00000000-0000-4000-8000-000000000001', 9001, 'owner', null),
	('00000000-0000-4000-8000-000000000002', 9001, 'manager', array[9101]),
	('00000000-0000-4000-8000-000000000003', 9002, 'staff', null);

do $$
declare
	u_owner uuid := '00000000-0000-4000-8000-000000000001';
	u_mgr   uuid := '00000000-0000-4000-8000-000000000002';
	u_other uuid := '00000000-0000-4000-8000-000000000003';
	u_new   uuid := '00000000-0000-4000-8000-000000000004';
	principals uuid[] := array[u_owner, u_mgr, u_other];
	labels text[] := array['owner', 'mgr', 'other'];
	u uuid;
	i int;
	n int;
	verdict text;
begin
	-- Reads. Only the fixture ids are counted, so a database that already holds
	-- rows (production, inside its own rollback) gives the same answer.
	for i in 1..3 loop
		u := principals[i];
		perform set_config('role', 'authenticated', true);
		perform set_config('request.jwt.claims',
			json_build_object('sub', u, 'role', 'authenticated')::text, true);

		select count(*) into n from public.device_settings where device_id in (9301, 9302, 9303);
		perform set_config('role', 'none', true);
		insert into tb values (labels[i] || ' reads device_settings', n::text,
			case i when 1 then '2' else '1' end);

		perform set_config('role', 'authenticated', true);
		select count(*) into n from public.location_tables where location_id in (9101, 9201);
		perform set_config('role', 'none', true);
		insert into tb values (labels[i] || ' reads location_tables', n::text, '1');

		perform set_config('role', 'authenticated', true);
		select count(*) into n from public.franchise_feature_config where franchise_id in (9001, 9002);
		perform set_config('role', 'none', true);
		insert into tb values (labels[i] || ' reads franchise_feature_config', n::text, '1');

		perform set_config('role', 'authenticated', true);
		select count(*) into n from public.permissions where franchise_id in (9001, 9002);
		perform set_config('role', 'none', true);
		-- The owner sees the manager's row too, via is_franchise_owner.
		insert into tb values (labels[i] || ' reads permissions', n::text,
			case i when 1 then '2' else '1' end);
	end loop;

	-- Writes. A denied insert raises 42501; a denied update is silently filtered
	-- by USING and reports zero rows, which is why both shapes are asserted.
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', u_mgr, 'role', 'authenticated')::text, true);
	begin
		insert into public.location_tables (location_id, table_number, capacity, shape, x, y, w, h)
			values (9101, 2, 4, 'rect', 0, 0, 1, 1);
		verdict := 'allowed';
	exception when insufficient_privilege then verdict := 'denied';
	end;
	perform set_config('role', 'none', true);
	-- Location-scoped managers are not franchise managers: the policy requires
	-- location_ids is null, as location_id is null did before the reshape.
	insert into tb values ('mgr writes location_tables in scope', verdict, 'denied');

	perform set_config('role', 'authenticated', true);
	update public.device_settings set settings = '{"t":1}' where device_id = 9301;
	get diagnostics n = row_count;
	perform set_config('role', 'none', true);
	insert into tb values ('mgr writes device_settings in scope', n::text, '1');

	perform set_config('role', 'authenticated', true);
	update public.device_settings set settings = '{"t":1}' where device_id = 9302;
	get diagnostics n = row_count;
	perform set_config('role', 'none', true);
	insert into tb values ('mgr writes device_settings out of scope', n::text, '0');

	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', u_owner, 'role', 'authenticated')::text, true);
	begin
		insert into public.location_tables (location_id, table_number, capacity, shape, x, y, w, h)
			values (9101, 3, 4, 'rect', 0, 0, 1, 1);
		verdict := 'allowed';
	exception when insufficient_privilege then verdict := 'denied';
	end;
	perform set_config('role', 'none', true);
	insert into tb values ('owner writes location_tables own franchise', verdict, 'allowed');

	perform set_config('role', 'authenticated', true);
	begin
		insert into public.location_tables (location_id, table_number, capacity, shape, x, y, w, h)
			values (9201, 3, 4, 'rect', 0, 0, 1, 1);
		verdict := 'allowed';
	exception when insufficient_privilege then verdict := 'denied';
	end;
	perform set_config('role', 'none', true);
	insert into tb values ('owner writes location_tables other franchise', verdict, 'denied');

	perform set_config('role', 'authenticated', true);
	update public.device_settings set settings = '{"t":2}' where device_id = 9303;
	get diagnostics n = row_count;
	perform set_config('role', 'none', true);
	insert into tb values ('owner writes device_settings other franchise', n::text, '0');

	perform set_config('role', 'authenticated', true);
	begin
		insert into public.permissions (user_id, franchise_id, role) values (u_new, 9001, 'staff');
		verdict := 'allowed';
	exception when insufficient_privilege then verdict := 'denied';
	end;
	perform set_config('role', 'none', true);
	insert into tb values ('owner grants permission own franchise', verdict, 'allowed');

	perform set_config('role', 'authenticated', true);
	begin
		insert into public.permissions (user_id, franchise_id, role) values (u_mgr, 9002, 'staff');
		verdict := 'allowed';
	exception when insufficient_privilege then verdict := 'denied';
	end;
	perform set_config('role', 'none', true);
	insert into tb values ('owner grants permission other franchise', verdict, 'denied');

	-- A location-scoped manager is not an owner anywhere.
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', u_mgr, 'role', 'authenticated')::text, true);
	begin
		insert into public.permissions (user_id, franchise_id, role) values (u_other, 9001, 'staff');
		verdict := 'allowed';
	exception when insufficient_privilege then verdict := 'denied';
	end;
	perform set_config('role', 'none', true);
	insert into tb values ('mgr grants permission own franchise', verdict, 'denied');

	perform set_config('request.jwt.claims', '', true);
end $$;

-- 20260729000200's trigger, which replaces the on delete cascade the reshape
-- dropped. Runs after the policy assertions because it destroys their fixtures.
insert into auth.users (id, email) values
	('00000000-0000-4000-8000-000000000005', 'multi-a@test.invalid');

insert into public.permissions (user_id, franchise_id, role, location_ids) values
	('00000000-0000-4000-8000-000000000005', 9001, 'manager', array[9101, 9102]);

-- devices.location_id is NOT NULL while its foreign key is on delete set null,
-- so a location with devices attached cannot be deleted at all — unrelated to
-- the reshape, and recorded in the audit rather than worked around here.
delete from public.devices where location_id = 9101;

delete from public.locations where location_id = 9101;

insert into tb values
	('deleting a location deletes the single-scope row',
		(select count(*)::text from public.permissions
			where user_id = '00000000-0000-4000-8000-000000000002'), '0'),
	('deleting a location prunes the multi-scope row',
		(select coalesce(location_ids::text, 'null') from public.permissions
			where user_id = '00000000-0000-4000-8000-000000000005'), '{9102}'),
	('deleting a location leaves full-franchise rows alone',
		(select coalesce(location_ids::text, 'null') from public.permissions
			where user_id = '00000000-0000-4000-8000-000000000001'), 'null');

select name, got, want, got = want as pass from tb order by pass, name;

rollback;
