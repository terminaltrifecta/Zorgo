-- user_settings has existed since the original schema dump but was never usable: RLS on
-- with zero policies, no unique on user_id (so upsert has nothing to conflict on), no FK,
-- and NOT NULL timestamps with no defaults. This makes it writable and adds the SMS
-- consent record for staff catering alerts.
--
-- The phone number itself is deliberately NOT stored here. Supabase Auth owns it:
-- auth.users.phone is only written by the OTP flow (updateUser -> verifyOtp), so it is a
-- verified number a user cannot forge. A copy in this table would drift and would be
-- self-writable under the policy below.

alter table public.user_settings
	alter column settings set default '{}'::jsonb,
	alter column created_at set default now(),
	alter column updated_at set default now();

alter table public.user_settings
	add constraint user_settings_user_id_key unique (user_id);

alter table public.user_settings
	add constraint user_settings_user_id_fkey
	foreign key (user_id) references auth.users (id) on delete cascade;

-- Consent is promoted out of `settings` because it is not a preference: the Twilio STOP
-- webhook must revoke it without read-modify-writing a jsonb blob the user may be editing
-- in the dashboard at the same moment. Column names mirror public.marketing_consent so
-- staff consent and customer consent are stated in one vocabulary.
alter table public.user_settings
	add column sms_consent_status text not null default 'none'
		check (sms_consent_status in ('none', 'subscribed', 'unsubscribed')),
	add column sms_consent_at timestamptz,
	add column sms_consent_revoked_at timestamptz,
	add column sms_consent_source text;

create trigger user_settings_set_updated_at
	before update on public.user_settings
	for each row execute function public.set_updated_at();

-- The entire write path. Opting in IS the user's own act, so consent is self-writable;
-- the backend writes the same columns as service_role on STOP, which bypasses RLS.
create policy user_settings_self on public.user_settings
	for all to authenticated
	using (user_id = auth.uid())
	with check (user_id = auth.uid());

-- Mirrors get_user_id_by_email so the STOP webhook can resolve a phone to a staff account.
-- Granted to service_role only, unlike its email sibling: an inbound number is attacker-
-- controlled, and exposing this to anon/authenticated would be a user-enumeration oracle.
-- Returns every match rather than one — two accounts may share a number, and STOP must
-- unsubscribe all of them.
create or replace function public.get_user_ids_by_phone(user_phone text)
returns table (id uuid)
language sql
security definer
set search_path to ''
as $$
  select id from auth.users
  where phone is not null
    and regexp_replace(phone, '\D', '', 'g') = regexp_replace(user_phone, '\D', '', 'g');
$$;

revoke all on function public.get_user_ids_by_phone(text) from public, anon, authenticated;
grant execute on function public.get_user_ids_by_phone(text) to service_role;
