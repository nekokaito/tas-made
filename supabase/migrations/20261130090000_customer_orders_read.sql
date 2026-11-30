begin;

create policy customer_orders_read on public.orders
for select to authenticated
using (user_id = (select auth.uid()) and (select private.is_customer()));

commit;
