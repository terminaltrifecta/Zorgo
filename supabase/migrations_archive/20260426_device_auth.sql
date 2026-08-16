alter table public.devices
	add column if not exists auth_secret_hash text,
	add column if not exists auth_user_id uuid,
	add column if not exists app_source text;

create table if not exists public.device_activation_requests (
	request_id uuid primary key default gen_random_uuid(),
	activation_code text not null unique,
	android_id text not null,
	app_source text not null,
	device_secret_hash text not null,
	device_name text null,
	status text not null check (status in ('pending', 'approved', 'rejected', 'claimed')),
	location_id bigint null,
	device_id bigint null,
	approved_by_user_id uuid null,
	expires_at timestamptz not null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index if not exists idx_device_activation_requests_android_id
	on public.device_activation_requests (android_id);

create index if not exists idx_device_activation_requests_status
	on public.device_activation_requests (status);
