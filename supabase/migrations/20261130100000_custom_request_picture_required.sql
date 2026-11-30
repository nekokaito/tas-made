begin;

create or replace function public.customer_submit_request(
  p_id uuid, p_title text, p_description text, p_reference_product_id uuid, p_image_public_id text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); item public.custom_orders;
begin
  if not private.is_customer() then raise exception 'Customer access required' using errcode='42501'; end if;
  if p_id is null or p_title is null or length(trim(p_title)) not between 1 and 100
    or p_description is null or length(trim(p_description)) not between 10 and 2000 then
    raise exception 'Invalid request details' using errcode='23514';
  end if;
  if p_image_public_id is null or p_image_public_id <> 'tasmade/custom-orders/' || actor::text || '/' || p_id::text then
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

commit;
