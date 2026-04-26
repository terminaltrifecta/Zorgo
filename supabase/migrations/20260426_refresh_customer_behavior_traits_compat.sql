create or replace function public.refresh_customer_behavior_traits(
	p_customer_id integer,
	p_location_id bigint,
	p_order_method integer,
	p_order_timestamp timestamptz
)
returns void
language plpgsql
as $$
begin
	-- Compatibility shim for legacy triggers that still invoke this signature.
	-- The current repo does not define the underlying implementation, so this
	-- no-op keeps order inserts from failing until the canonical traits pipeline
	-- is restored in database migrations.
	return;
end;
$$;
