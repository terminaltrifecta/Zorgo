-- portion_schemes had RLS on with zero policies, so the anon/authenticated menu
-- fetch got a null `portion_scheme` embed and every rule came back unportionable.
create policy "select portion schemes for auth users"
on public.portion_schemes
for select
to anon, authenticated
using (true);
