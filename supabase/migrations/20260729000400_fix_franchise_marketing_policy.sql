-- docs/authorization-audit.md §7. The policy's tenant check compares a column to
-- itself:
--
--   permissions.franchise_id = permissions.franchise_id
--
-- which is true for every row, so the EXISTS reduces to "does this user hold any
-- permissions row at all". Any user of any franchise can read and write every
-- franchise's marketing. The intended right-hand side is the row being accessed.
--
-- The policy is FOR ALL to public rather than to authenticated, which is left
-- alone: with the comparison fixed, anon has no auth.uid() to match, so the
-- subquery returns no rows and the grant closes for anon too.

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
