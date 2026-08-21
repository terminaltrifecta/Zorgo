create table if not exists public.base_item_images (
  image_id       bigint generated always as identity primary key,
  base_item_id   integer not null references public.base_items(base_item_id) on delete cascade,
  alias          text    not null,
  raw_path       text,
  processed_path text,
  sort_index     smallint not null default 0,
  created_at     timestamptz not null default now(),
  constraint has_an_image check (raw_path is not null or processed_path is not null)
);

create index if not exists base_item_images_item_sort_idx
  on public.base_item_images (base_item_id, sort_index);

alter table public.base_item_images enable row level security;

-- Read is public: menu images are served on the ordering sites, which fetch as
-- anon. Writes carry no policy at all — every writer is service role
-- (background_workers/lib/baseItemImage.ts, main_service/routes/item-image.ts),
-- which bypasses RLS. Granting them to `authenticated` would reach further than
-- any writer needs: device, site and dashboard tokens all carry that role, so
-- `using (true)` would let any POS rewrite any franchise's images.
--
-- The table and four policies were applied to production by hand ahead of this
-- file, so both halves are written to converge rather than to assume a clean
-- slate: the drops below remove the three write policies that hand-application
-- added, which are the exact grant the paragraph above rules out.
drop policy if exists "insert base item images for auth users" on public.base_item_images;
drop policy if exists "update base item images for auth users" on public.base_item_images;
drop policy if exists "delete base item images for auth users" on public.base_item_images;

drop policy if exists "select base item images for auth users" on public.base_item_images;
create policy "select base item images for auth users" on public.base_item_images
  for select to anon, authenticated using (true);

-- Guarded on the source column rather than run bare: the drop at the end removes
-- it, so a second run would fail on `b.image_path` not existing. The backfill is
-- the one statement here that cannot be written `if not exists`.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'base_items' and column_name = 'image_path'
  ) then
    insert into public.base_item_images (base_item_id, alias, raw_path, processed_path, sort_index)
    select
      b.base_item_id,
      b.name,
      case when exists (
        select 1 from storage.objects o
        where o.bucket_id = 'product-images'
          and o.name = 'base_items/' || b.base_item_id || '/unprocessed.png'
      ) then 'base_items/' || b.base_item_id || '/unprocessed.png' end,
      b.image_path,
      0
    from public.base_items b
    where b.image_path is not null
      and not exists (
        select 1 from public.base_item_images existing
        where existing.base_item_id = b.base_item_id
      );
  end if;
end $$;

alter table public.base_items drop column if exists image_path;
