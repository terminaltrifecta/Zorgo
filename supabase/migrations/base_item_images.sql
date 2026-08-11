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

create policy "select base item images for auth users" on public.base_item_images
  for select to anon, authenticated using (true);
create policy "insert base item images for auth users" on public.base_item_images
  for insert to authenticated with check (true);
create policy "update base item images for auth users" on public.base_item_images
  for update to authenticated using (true) with check (true);
create policy "delete base item images for auth users" on public.base_item_images
  for delete to authenticated using (true);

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

alter table public.base_items drop column if exists image_path;
