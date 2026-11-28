begin;
alter table public.users add constraint users_name_valid check (length(trim(name)) between 1 and 160);
alter table public.users add constraint users_block_reason_required check (not is_blocked or coalesce(length(trim(block_reason)),0)>0);
alter table public.orders add constraint orders_failure_reason_required check (status<>'not_completed' or coalesce(length(trim(status_reason)),0)>0);
alter table public.payments add constraint payments_rejection_reason_required check (status<>'rejected' or coalesce(length(trim(rejection_reason)),0)>0);
alter table public.payments add constraint payments_sender_valid check (sender_number ~ '^01[3-9][0-9]{8}$');
alter table public.payment_methods add constraint payment_methods_name_valid check (length(trim(account_name)) between 1 and 160);
alter table public.products add constraint products_image_required check (length(trim(image_url))>0 and length(trim(image_public_id))>0);
alter table public.products add constraint products_slug_valid check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
alter table public.products add constraint products_tags_limit check (cardinality(tags)<=20);
alter table public.custom_orders add constraint custom_title_valid check (length(trim(title)) between 1 and 160);
alter table public.custom_orders add constraint custom_rejection_reason_required check (status<>'rejected' or coalesce(length(trim(admin_note)),0)>0);

create function public.cms_filter_orders(p_verified boolean) returns setof public.orders
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query select o.* from public.orders o where
    exists(select 1 from public.payments p where p.order_id=o.id and p.status='verified')=p_verified;
end; $$;
revoke all on function public.cms_filter_orders(boolean) from public,anon,authenticated;
grant execute on function public.cms_filter_orders(boolean) to authenticated;

create index products_creator on public.products(created_by);
create index favorites_product on public.favorites(product_id);
create index cart_items_product on public.cart_items(product_id);
create index custom_orders_reference on public.custom_orders(reference_product_id);
create index custom_orders_admin on public.custom_orders(admin_id);
create index orders_admin on public.orders(admin_id);
create index users_blocked_by on public.users(blocked_by);
create index payment_methods_creator on public.payment_methods(created_by);
create index payments_method on public.payments(payment_method_id);
create index payments_verifier on public.payments(verified_by);
create index notifications_order on public.notifications(order_id);
create index notifications_request on public.notifications(custom_order_id);
create index notifications_payment on public.notifications(payment_id);
create index visitors_user on public.visitors(user_id);
commit;
