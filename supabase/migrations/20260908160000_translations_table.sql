-- PROJ-13 — generic translations table: attach a locale'd value to any row of any
-- table without adding a column per table per language. First consumer is Arabic
-- names for Al Masgoof's base_items (franchise 17); receipts/POS read path is a
-- follow-up once locale plumbing through the order pipeline is decided.
create table if not exists public.translations (
    id bigint generated always as identity primary key,
    table_name text not null,
    row_id bigint not null,
    field_name text not null,
    locale text not null,
    value text not null,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    unique (table_name, row_id, field_name, locale)
);

create index if not exists translations_lookup_idx
    on public.translations (table_name, row_id, locale);

alter table public.translations enable row level security;

create policy "select translations for auth users" on public.translations
    for select to anon, authenticated using (true);

create policy "insert translations for auth users" on public.translations
    for insert to authenticated with check (true);

create policy "update translations for auth users" on public.translations
    for update to authenticated using (true) with check (true);

create policy "delete translations for auth users" on public.translations
    for delete to authenticated using (true);
