begin;

grant insert(user_id, product_id), delete on public.favorites to authenticated;

create policy customer_favorites_read on public.favorites
for select to authenticated
using (user_id = (select auth.uid()) and (select private.is_customer()));

create policy customer_favorites_insert on public.favorites
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (select private.is_customer())
  and exists (select 1 from public.products where id = product_id and is_active)
);

create policy customer_favorites_delete on public.favorites
for delete to authenticated
using (user_id = (select auth.uid()) and (select private.is_customer()));

commit;
