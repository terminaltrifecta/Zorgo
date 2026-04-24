-- Phase 2 Personal Marketer: new run-based execution model
-- Adds:
--   * personal_marketer_runs  (replaces message_blasts)
--   * outbound_messages       (replaces sent_messages_log)
-- Also rewires shortened_urls to point at the new model.

-- ---------------------------------------------------------------
-- personal_marketer_runs
-- ---------------------------------------------------------------
create table if not exists public.personal_marketer_runs (
    id uuid primary key default gen_random_uuid(),
    franchise_id integer not null,
    source text not null check (source in ('agent', 'manual')),
    status text not null default 'created' check (status in (
        'created', 'queued', 'fanout_running', 'fanout_completed',
        'completed', 'failed', 'cancelled'
    )),
    requested_strategy_id text,
    requested_override jsonb,
    promotion_id integer,
    dry_run boolean not null default true,
    requested_by_user_id uuid,
    summary jsonb,
    metadata jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists personal_marketer_runs_franchise_created_idx
    on public.personal_marketer_runs (franchise_id, created_at desc);

create index if not exists personal_marketer_runs_status_idx
    on public.personal_marketer_runs (status);

-- ---------------------------------------------------------------
-- outbound_messages
-- ---------------------------------------------------------------
create table if not exists public.outbound_messages (
    id uuid primary key default gen_random_uuid(),
    run_id uuid not null references public.personal_marketer_runs (id)
        on delete cascade,
    franchise_id integer not null,
    customer_id integer not null,
    channel text not null check (channel in ('sms', 'email')),
    status text not null default 'created' check (status in (
        'created', 'scheduled', 'dry_run', 'sent', 'skipped_opted_out',
        'skipped_cooldown', 'failed', 'cancelled'
    )),
    strategy_id text not null,
    strategy_variant_id text,
    used_fallback boolean default false,
    ai_refinement jsonb,
    scheduled_for timestamptz,
    sent_at timestamptz,
    recipient_address text,
    provider_message_id text,
    shortened_url_id uuid,
    rendered_text text,
    rendered_subject text,
    recommendation_metadata jsonb,
    error_message text,
    metadata jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists outbound_messages_run_idx
    on public.outbound_messages (run_id);

create index if not exists outbound_messages_franchise_customer_sent_idx
    on public.outbound_messages (franchise_id, customer_id, sent_at desc);

create unique index if not exists outbound_messages_provider_message_id_idx
    on public.outbound_messages (provider_message_id)
    where provider_message_id is not null;

-- Ensure one outbound row per (run, customer, channel) for idempotent fanout.
create unique index if not exists outbound_messages_run_customer_channel_idx
    on public.outbound_messages (run_id, customer_id, channel);

-- ---------------------------------------------------------------
-- shortened_urls: swap blast_id for run / outbound_message linkage
-- ---------------------------------------------------------------
alter table public.shortened_urls
    add column if not exists run_id uuid
        references public.personal_marketer_runs (id) on delete set null;

alter table public.shortened_urls
    add column if not exists outbound_message_id uuid
        references public.outbound_messages (id) on delete set null;

create index if not exists shortened_urls_run_idx
    on public.shortened_urls (run_id);

create index if not exists shortened_urls_outbound_idx
    on public.shortened_urls (outbound_message_id);
    
-- ---------------------------------------------------------------
-- RPC: create_outbound_message_and_short_url
-- Atomically insert an outbound_message + shortened_url for SMS fanout.
-- Mirrors the old create_sms_log RPC but on the new schema.
-- ---------------------------------------------------------------
create or replace function public.create_outbound_message_and_short_url(
    run_id uuid,
    franchise_id integer,
    customer_id integer,
    channel text,
    strategy_id text,
    phone_number text,
    promotion_id integer,
    order_id integer,
    cart_data jsonb,
    slug text,
    expires_at timestamptz,
    sent_at timestamptz,
    dry_run boolean,
    rendered_text text,
    strategy_variant_id text,
    used_fallback boolean,
    ai_refinement jsonb,
    recommendation_metadata jsonb,
    short_url_metadata jsonb
)
returns table (
    outbound_message_id uuid,
    shortened_url_id uuid
)
language plpgsql
security definer
as $$
declare
    v_outbound_id uuid;
    v_short_id uuid;
begin
    insert into public.outbound_messages (
        run_id, franchise_id, customer_id, channel, status, strategy_id,
        strategy_variant_id, used_fallback, ai_refinement, scheduled_for,
        sent_at, recipient_address, rendered_text, recommendation_metadata
    ) values (
        run_id, franchise_id, customer_id, channel,
        case when dry_run then 'dry_run' else 'sent' end,
        strategy_id, strategy_variant_id, coalesce(used_fallback, false),
        ai_refinement, sent_at, sent_at, phone_number, rendered_text,
        recommendation_metadata
    )
    returning id into v_outbound_id;

    insert into public.shortened_urls (
        slug, run_id, outbound_message_id, order_id, cart_data,
        promotion_id, expires_at, is_active, metadata
    ) values (
        slug, run_id, v_outbound_id, order_id, cart_data,
        promotion_id, expires_at, true, short_url_metadata
    )
    returning id into v_short_id;

    update public.outbound_messages
    set shortened_url_id = v_short_id,
        updated_at = now()
    where id = v_outbound_id;

    return query select v_outbound_id, v_short_id;
end;
$$;

grant execute on function public.create_outbound_message_and_short_url(
    uuid, integer, integer, text, text, text, integer, integer, jsonb,
    text, timestamptz, timestamptz, boolean, text, text, boolean, jsonb, jsonb, jsonb
) to service_role, authenticated;
