-- portion_schemes had RLS on with zero policies, so the anon/authenticated menu
-- fetch got a null `portion_scheme` embed and every rule came back unportionable.

-- Production was patched by hand with an "Enable read access for all users"
-- policy granting the same read to `public`, which is every role rather than the
-- two that fetch menus. Dropped here so the table ends up with one select policy
-- and not two overlapping ones; on a database that never had it this is a no-op.
drop policy if exists "Enable read access for all users" on public.portion_schemes;

drop policy if exists "select portion schemes for auth users" on public.portion_schemes;
create policy "select portion schemes for auth users"
on public.portion_schemes
for select
to anon, authenticated
using (true);
