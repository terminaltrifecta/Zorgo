create table if not exists public.diagnostic_runs (
	run_id uuid primary key default gen_random_uuid(),
	device_id bigint not null references public.devices(device_id) on delete cascade,
	location_id bigint null,
	franchise_id bigint null,
	initiated_by_user_id uuid null,
	run_type text not null check (run_type in ('guided_full', 'single')),
	status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed')),
	overall_outcome text not null default 'pending' check (overall_outcome in ('pending', 'running', 'pass', 'fail', 'timeout')),
	requested_commands jsonb not null default '[]'::jsonb,
	report jsonb not null default '{}'::jsonb,
	created_at timestamptz not null default now(),
	started_at timestamptz not null default now(),
	completed_at timestamptz null,
	updated_at timestamptz not null default now()
);

create index if not exists idx_diagnostic_runs_device_id
	on public.diagnostic_runs (device_id, created_at desc);

create table if not exists public.diagnostic_commands (
	command_id uuid primary key default gen_random_uuid(),
	diagnostic_run_id uuid not null references public.diagnostic_runs(run_id) on delete cascade,
	device_id bigint not null references public.devices(device_id) on delete cascade,
	command_type text not null check (command_type in ('send_test_order', 'test_print_order', 'test_reader_connectivity', 'open_cash_drawer')),
	status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'failed', 'timed_out')),
	payload jsonb not null default '{}'::jsonb,
	result jsonb not null default '{}'::jsonb,
	error_message text null,
	created_at timestamptz not null default now(),
	started_at timestamptz null,
	completed_at timestamptz null,
	updated_at timestamptz not null default now()
);

create index if not exists idx_diagnostic_commands_run_id
	on public.diagnostic_commands (diagnostic_run_id, created_at);

create index if not exists idx_diagnostic_commands_device_pending
	on public.diagnostic_commands (device_id, status, created_at);

create table if not exists public.diagnostic_orders (
	order_id bigint primary key references public.orders(order_id) on delete cascade,
	diagnostic_run_id uuid not null references public.diagnostic_runs(run_id) on delete cascade,
	diagnostic_command_id uuid not null references public.diagnostic_commands(command_id) on delete cascade,
	device_id bigint not null references public.devices(device_id) on delete cascade,
	order_tag text not null,
	created_at timestamptz not null default now()
);

create index if not exists idx_diagnostic_orders_run_id
	on public.diagnostic_orders (diagnostic_run_id, created_at desc);
