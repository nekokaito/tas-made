begin;

create policy customer_requests_read on public.custom_orders
for select to authenticated
using (user_id = (select auth.uid()) and (select private.is_customer()));

create function public.customer_submit_request(
  p_id uuid, p_title text, p_description text, p_reference_product_id uuid, p_image_public_id text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); item public.custom_orders;
begin
  if not private.is_customer() then raise exception 'Customer access required' using errcode='42501'; end if;
  if p_id is null or p_title is null or length(trim(p_title)) not between 1 and 100
    or p_description is null or length(trim(p_description)) not between 10 and 2000 then
    raise exception 'Invalid request details' using errcode='23514';
  end if;
  if p_image_public_id is not null and p_image_public_id <> 'tasmade/custom-orders/' || actor::text || '/' || p_id::text then
    raise exception 'Invalid reference image ownership' using errcode='23514';
  end if;
  if p_reference_product_id is not null then
    perform 1 from public.products where id=p_reference_product_id and is_active for share;
    if not found then raise exception 'Reference product unavailable' using errcode='P0002'; end if;
  end if;
  insert into public.custom_orders(id,user_id,title,description,reference_product_id,reference_image_public_id)
  values(p_id,actor,trim(p_title),trim(p_description),p_reference_product_id,
    p_image_public_id)
  on conflict(id) do nothing;
  select * into item from public.custom_orders where id=p_id for update;
  if item.user_id <> actor then raise exception 'Request unavailable' using errcode='42501'; end if;
  if item.title <> trim(p_title) or item.description <> trim(p_description)
    or item.reference_product_id is distinct from p_reference_product_id
    or item.reference_image_public_id is distinct from p_image_public_id then
    raise exception 'Request already submitted with different details' using errcode='40001';
  end if;
  return item.id;
end; $$;

create function public.customer_review_quote(p_id uuid,p_status text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); item public.custom_orders; basket uuid;
begin
  if not private.is_customer() then raise exception 'Customer access required' using errcode='42501'; end if;
  if p_status is null or p_status not in ('accepted','declined') then
    raise exception 'Invalid quote decision' using errcode='23514';
  end if;
  select * into item from public.custom_orders where id=p_id and user_id=actor for update;
  if not found then raise exception 'Request not found' using errcode='P0002'; end if;
  if item.status=p_status then return item.id; end if;
  if item.status <> 'quoted' then raise exception 'Quote already changed. Reload.' using errcode='40001'; end if;
  update public.custom_orders set status=p_status,
    accepted_at=case when p_status='accepted' then now() end where id=p_id;
  if p_status='accepted' then
    insert into public.carts(user_id) values(actor) on conflict(user_id) do nothing;
    select id into basket from public.carts where user_id=actor for update;
    insert into public.cart_items(cart_id,custom_order_id,quantity) values(basket,p_id,1)
      on conflict do nothing;
  end if;
  return item.id;
end; $$;

revoke all on function public.customer_submit_request(uuid,text,text,uuid,text) from public,anon;
revoke all on function public.customer_review_quote(uuid,text) from public,anon;
grant execute on function public.customer_submit_request(uuid,text,text,uuid,text) to authenticated;
grant execute on function public.customer_review_quote(uuid,text) to authenticated;

commit;
