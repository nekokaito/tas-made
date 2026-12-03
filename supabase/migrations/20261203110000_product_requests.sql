begin;

alter table public.custom_orders
  add column is_product_request boolean not null default false,
  add constraint product_request_has_product
    check (not is_product_request or reference_product_id is not null);

create unique index one_open_product_request_per_customer
  on public.custom_orders (user_id, reference_product_id)
  where is_product_request and status in ('pending', 'quoted', 'accepted');

create function public.customer_request_product(p_product_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_id uuid := auth.uid();
  product public.products;
  request_id uuid;
begin
  if not private.is_customer() then
    raise exception 'Customer access required' using errcode = '42501';
  end if;

  -- Keep availability stable through creation, without changing catalog stock.
  select * into product
    from public.products
    where id = p_product_id and is_active
    for share;
  if not found then
    raise exception 'Product unavailable' using errcode = 'P0002';
  end if;

  select id into request_id from public.custom_orders
    where user_id = customer_id and reference_product_id = p_product_id
      and is_product_request and status in ('pending', 'quoted', 'accepted');
  if found then return request_id; end if;

  if product.stock > 0 then
    raise exception 'Product is in stock' using errcode = 'P0001';
  end if;

  insert into public.custom_orders (
    user_id, reference_product_id, title, description, is_product_request
  ) values (
    customer_id, product.id, product.name, 'Please make another of this product.', true
  )
  on conflict (user_id, reference_product_id)
    where is_product_request and status in ('pending', 'quoted', 'accepted')
    do nothing
  returning id into request_id;

  if not found then
    select id into request_id from public.custom_orders
      where user_id = customer_id and reference_product_id = p_product_id
        and is_product_request and status in ('pending', 'quoted', 'accepted');
    if not found then
      raise exception 'Product request changed. Please retry.' using errcode = '40001';
    end if;
  end if;
  return request_id;
end;
$$;

revoke all on function public.customer_request_product(uuid) from public, anon;
grant execute on function public.customer_request_product(uuid) to authenticated;

commit;
