-- routes/invites.ts needs to know whether an invitee has ever accepted, not just
-- whether a row exists for them: generateLink creates the auth.users row at the
-- first invite, so "does the user exist" is always true on a re-invite and sent
-- the wrong email. email_confirmed_at is the question actually being asked.
--
-- The return type changes, so this is a drop rather than a replace. One caller.

begin;

drop function if exists public.get_user_id_by_email(text);

create function public.get_user_id_by_email(user_email text)
returns table (id uuid, email_confirmed_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select id, email_confirmed_at from auth.users where email = user_email limit 1;
$$;

alter function public.get_user_id_by_email(text) owner to postgres;

-- Only the backend calls this. The old grants exposed an email → user id oracle
-- to anon and authenticated, which nothing needed.
revoke all on function public.get_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.get_user_id_by_email(text) to service_role;

commit;
