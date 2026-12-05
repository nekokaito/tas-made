begin;

create table public.delivery_rates (
  id boolean primary key default true check (id),
  inside numeric(10,2) not null check (inside >= 0),
  outside numeric(10,2) not null check (outside >= 0),
  version integer not null default 1 check (version > 0)
);

insert into public.delivery_rates (inside, outside) values (80, 130);

alter table public.delivery_rates enable row level security;
revoke all on public.delivery_rates from public, anon, authenticated;
grant select on public.delivery_rates to authenticated;
create policy delivery_rates_read on public.delivery_rates
  for select to authenticated using (true);

create function public.cms_save_delivery_rates(
  p_inside numeric, p_outside numeric, p_expected_version integer
) returns table (inside numeric, outside numeric, version integer)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_inside is null or p_outside is null
    or p_inside not between 0 and 99999999.99 or p_outside not between 0 and 99999999.99
    or p_inside <> trunc(p_inside, 2) or p_outside <> trunc(p_outside, 2) then
    raise exception 'Enter valid delivery charges with up to two decimal places.' using errcode = '23514';
  end if;

  return query
    update public.delivery_rates r
    set inside = p_inside, outside = p_outside, version = r.version + 1
    where r.id and r.version = p_expected_version
    returning r.inside, r.outside, r.version;
  if not found then
    raise exception 'Delivery charges changed. Reload the saved charges before trying again.' using errcode = '40001';
  end if;
end;
$$;
revoke all on function public.cms_save_delivery_rates(numeric, numeric, integer) from public, anon, authenticated;
grant execute on function public.cms_save_delivery_rates(numeric, numeric, integer) to authenticated;

create or replace function public.customer_start_checkout(
  p_id uuid, p_delivery jsonb, p_items jsonb, p_total numeric
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  customer uuid := auth.uid();
  method_id uuid;
  existing public.orders;
  draft_customer uuid;
  items jsonb;
  item_count integer;
  subtotal numeric;
  charge numeric;
  zone text := p_delivery->>'zone';
  district text := p_delivery->>'district';
  customer_name text := trim(p_delivery->>'name');
  customer_phone text := trim(p_delivery->>'phone');
  customer_email text := lower(trim(p_delivery->>'email'));
  street text := trim(p_delivery->>'address');
begin
  if not private.is_customer() then
    raise exception 'Customer access required.' using errcode = '42501';
  end if;
  -- Serialize retries and ensure a concurrent block cannot slip past authorization.
  perform 1 from public.users where id = customer and not is_blocked for no key update;
  if not found then raise exception 'Customer access required.' using errcode = '42501'; end if;

  select * into existing from public.orders where id = p_id;
  if found then
    if existing.user_id = customer and existing.checkout_payment_method_id is not null then
      return existing.id;
    end if;
    raise exception 'Start a new checkout from your bag.' using errcode = 'PT409';
  end if;

  select user_id into draft_customer from private.checkout_drafts where id = p_id;
  if found then
    if draft_customer = customer then return p_id; end if;
    raise exception 'Start a new checkout from your bag.' using errcode = 'PT409';
  end if;

  if p_id is null or p_total is null or p_total <= 0 or p_total > 99999999.99
    or coalesce(length(customer_name),0) not between 1 and 160
    or coalesce(customer_phone,'') !~ '^\+?[0-9 ()-]{7,30}$'
    or regexp_replace(customer_phone, '[^0-9]', '', 'g') !~ '^[0-9]{7,15}$'
    or coalesce(customer_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(customer_email) > 254
    or coalesce(length(regexp_replace(street, '[[:space:]]', '', 'g')),0) = 0
    or length(street) > 500
    or coalesce(zone,'') not in ('inside', 'outside')
    or (zone = 'outside' and coalesce(district,'') not in (
      'Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura',
      'Brahmanbaria', 'Chandpur', 'Chapainawabganj', 'Chattogram', 'Chuadanga',
      'Cox’s Bazar', 'Cumilla', 'Dhaka', 'Dinajpur', 'Faridpur', 'Feni',
      'Gaibandha', 'Gazipur', 'Gopalganj', 'Habiganj', 'Jamalpur', 'Jashore',
      'Jhalakathi', 'Jhenaidah', 'Joypurhat', 'Khagrachhari', 'Khulna',
      'Kishoreganj', 'Kurigram', 'Kushtia', 'Lakshmipur', 'Lalmonirhat',
      'Madaripur', 'Magura', 'Manikganj', 'Meherpur', 'Moulvibazar',
      'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj',
      'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna',
      'Panchagarh', 'Patuakhali', 'Pirojpur', 'Rajbari', 'Rajshahi', 'Rangamati',
      'Rangpur', 'Satkhira', 'Shariatpur', 'Sherpur', 'Sirajganj', 'Sunamganj',
      'Sylhet', 'Tangail', 'Thakurgaon'
    )) then
    raise exception 'Check the delivery details and total.' using errcode = 'PT400';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Check the items in your bag.' using errcode = 'PT400';
  end if;
  item_count := jsonb_array_length(p_items);
  if item_count not between 1 and 100
    or exists (
      select 1 from jsonb_to_recordset(p_items) i(product_id uuid, custom_order_id uuid, quantity integer)
      where num_nonnulls(i.product_id, i.custom_order_id) <> 1
        or i.quantity is null or i.quantity <= 0
        or (i.custom_order_id is not null and i.quantity <> 1)
    ) or exists (
      select 1 from jsonb_to_recordset(p_items) i(product_id uuid, custom_order_id uuid)
      group by i.product_id, i.custom_order_id having count(*) > 1
    ) then
    raise exception 'Check the items in your bag.' using errcode = 'PT400';
  end if;

  select id into method_id from public.payment_methods
    where provider = 'bkash' and is_active order by created_at desc, id desc limit 1 for share;
  if method_id is null then
    raise exception 'bKash is currently unavailable. Please try again later.' using errcode = 'PT503';
  end if;

  items := private.resolve_checkout_items(customer, p_items);
  select sum(i.unit_price * i.quantity) into subtotal
    from jsonb_to_recordset(items) i(unit_price numeric, quantity integer);

  select case zone when 'inside' then r.inside else r.outside end
    into charge from public.delivery_rates r where r.id;
  if not found then
    raise exception 'Delivery charges are unavailable. Please try again later.' using errcode = 'PT503';
  end if;
  if p_total <> subtotal + charge then
    raise exception 'An item price or delivery charge changed. Review the updated total before paying.' using errcode = 'PT409';
  end if;

  insert into private.checkout_drafts(
    id, user_id, payment_method_id, customer_name, customer_phone, customer_email,
    delivery_address, subtotal, delivery_charge, items
  ) values (
    p_id, customer, method_id, customer_name, customer_phone, customer_email,
    street || E'\n' || case zone when 'inside' then 'Inside Dhaka' else district || ' · Outside Dhaka' end, subtotal, charge, items
  );
  return p_id;
end;
$$;

commit;
