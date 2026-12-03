create table public.reels (
  id uuid primary key default gen_random_uuid(),
  instagram_url text not null unique
    check (instagram_url ~ '^https://www\.instagram\.com/reel/[A-Za-z0-9_-]{1,64}/$'),
  product_id uuid references public.products(id) on delete set null,
  is_published boolean not null default false,
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reels_product_id_idx on public.reels(product_id);
create index reels_published_order_idx on public.reels(display_order, created_at, id)
  where is_published;

create trigger touch_updated_at before update on public.reels
  for each row execute function private.touch_updated_at();

alter table public.reels enable row level security;
revoke all on public.reels from public, anon, authenticated;
grant select on public.reels to anon, authenticated;
grant insert (instagram_url, product_id, is_published, display_order),
  update (instagram_url, product_id, is_published, display_order), delete
  on public.reels to authenticated;

create policy published_reels on public.reels for select to anon, authenticated
  using (is_published);
create policy admin_read on public.reels for select to authenticated
  using ((select private.is_admin()));
create policy admin_insert on public.reels for insert to authenticated
  with check ((select private.is_admin()));
create policy admin_update on public.reels for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_delete on public.reels for delete to authenticated
  using ((select private.is_admin()));
