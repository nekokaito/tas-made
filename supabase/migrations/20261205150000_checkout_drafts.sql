begin;

create table private.checkout_drafts (
  id uuid primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  payment_method_id uuid not null references public.payment_methods(id),
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null,
  delivery_address text not null,
  subtotal numeric(10,2) not null,
  delivery_charge numeric(10,2) not null,
  items jsonb not null
);
revoke all on private.checkout_drafts from public, anon, authenticated;

create function private.resolve_checkout_items(p_customer uuid, p_items jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare items jsonb;
begin
  perform p.id from public.products p
    where p.id in (select i.product_id from jsonb_to_recordset(p_items) i(product_id uuid))
    order by p.id for update;
  perform c.id from public.custom_orders c
    where c.user_id = p_customer
      and c.id in (select i.custom_order_id from jsonb_to_recordset(p_items) i(custom_order_id uuid))
    order by c.id for update;

  with resolved as (
    select i.product_id, i.custom_order_id, i.quantity,
      coalesce(p.name, c.title) as item_name, coalesce(p.price, c.quoted_price) as unit_price
    from jsonb_to_recordset(p_items) i(product_id uuid, custom_order_id uuid, quantity integer)
    left join public.products p on p.id = i.product_id and p.is_active and p.stock >= i.quantity
    left join public.custom_orders c on c.id = i.custom_order_id and c.user_id = p_customer and c.status = 'accepted'
    where p.id is not null or c.id is not null
  )
  select jsonb_agg(to_jsonb(resolved)) into items from resolved;
  if coalesce(jsonb_array_length(items),0) <> jsonb_array_length(p_items) then
    raise exception 'An item is unavailable or has insufficient stock. Check your bag.' using errcode = 'PT409';
  end if;

  return items;
end;
$$;
revoke all on function private.resolve_checkout_items(uuid, jsonb) from public, anon, authenticated;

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

  charge := case zone when 'inside' then 80 else 130 end;
  if p_total <> subtotal + charge then
    raise exception 'An item price has changed. Update your bag before paying.' using errcode = 'PT409';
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

create or replace function public.customer_checkout_status(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.is_customer() then
    raise exception 'Customer access required.' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'id', o.id, 'reference', o.order_number, 'subtotal', o.subtotal, 'delivery', o.delivery_charge,
    'total', o.total_amount, 'status', o.status,
    'account', jsonb_build_object('name', m.account_name, 'number', m.account_number,
      'type', m.account_type, 'active', m.is_active),
    'payment', latest.info,
    'items', (select jsonb_agg(jsonb_build_object(
      'productId', i.product_id, 'customOrderId', i.custom_order_id, 'name', i.item_name,
      'quantity', i.quantity, 'price', i.unit_price
    ) order by i.item_name, i.id) from public.order_items i where i.order_id = o.id)
  ) into result
  from public.orders o
  join public.payment_methods m on m.id = o.checkout_payment_method_id
  left join lateral (
    select jsonb_build_object('status', p.status, 'reason', p.rejection_reason) as info
    from public.payments p where p.order_id = o.id
    order by case p.status when 'verified' then 0 when 'pending' then 1 else 2 end,
      p.created_at desc, p.id desc limit 1
  ) latest on true
  where o.id = p_id and o.user_id = auth.uid();
  if result is not null then return result; end if;

  select jsonb_build_object(
    'id', d.id, 'reference', null, 'status', 'draft', 'payment', null,
    'subtotal', d.subtotal, 'delivery', d.delivery_charge, 'total', d.subtotal + d.delivery_charge,
    'account', jsonb_build_object('name', m.account_name, 'number', m.account_number,
      'type', m.account_type, 'active', m.is_active),
    'items', (select jsonb_agg(jsonb_build_object(
      'productId', i.product_id, 'customOrderId', i.custom_order_id, 'name', i.item_name,
      'quantity', i.quantity, 'price', i.unit_price
    ) order by i.item_name, coalesce(i.product_id, i.custom_order_id))
    from jsonb_to_recordset(d.items)
      i(product_id uuid, custom_order_id uuid, item_name text, quantity integer, unit_price numeric))
  ) into result
  from private.checkout_drafts d
  join public.payment_methods m on m.id = d.payment_method_id
  where d.id = p_id and d.user_id = auth.uid();
  if result is null then raise exception 'Checkout order not found.' using errcode = 'PT404'; end if;
  return result;
end;
$$;

create or replace function public.customer_submit_checkout_payment(
  p_id uuid, p_submission_id uuid, p_sender text, p_transaction text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  customer uuid := auth.uid();
  purchase public.orders;
  draft private.checkout_drafts;
  items jsonb;
  subtotal numeric;
  payment public.payments;
  method public.payment_methods;
  trx text := upper(trim(p_transaction));
begin
  if not private.is_customer() then
    raise exception 'Customer access required.' using errcode = '42501';
  end if;
  -- Serialize checkout starts and submissions for this customer, including retries.
  perform 1 from public.users where id = customer and not is_blocked for no key update;
  if not found then raise exception 'Customer access required.' using errcode = '42501'; end if;
  if p_submission_id is null or coalesce(p_sender,'') !~ '^01[3-9][0-9]{8}$'
    or coalesce(trx,'') !~ '^[A-Z0-9]{1,100}$' then
    raise exception 'Check the bKash sender number and transaction ID.' using errcode = 'PT400';
  end if;

  select * into purchase from public.orders
    where id = p_id and user_id = customer and checkout_payment_method_id is not null for update;
  if not found then
    select * into draft from private.checkout_drafts
      where id = p_id and user_id = customer for update;
    if not found then raise exception 'Checkout order not found.' using errcode = 'PT404'; end if;
  end if;

  select * into payment from public.payments where id = p_submission_id;
  if found then
    if payment.order_id = p_id and payment.sender_number = p_sender and payment.transaction_id = trx then
      return payment.id;
    end if;
    raise exception 'This payment submission is already in use.' using errcode = 'PT409';
  end if;

  select * into payment from public.payments where order_id = p_id and status in ('pending', 'verified');
  if found then
    if payment.sender_number = p_sender and payment.transaction_id = trx then return payment.id; end if;
    raise exception 'A payment has already been submitted for this order.' using errcode = 'PT409';
  end if;
  if purchase.id is not null and purchase.status <> 'pending' then
    raise exception 'This order is closed.' using errcode = 'PT409';
  end if;
  if exists (select 1 from public.payments where provider = 'bkash'
    and upper(trim(transaction_id)) = trx and status = 'verified') then
    raise exception 'This transaction has already been verified.' using errcode = 'PT409';
  end if;

  if draft.id is not null then
    -- A draft holds payment instructions without reserving inventory.
    begin
      items := private.resolve_checkout_items(customer, draft.items);
    exception when sqlstate 'PT409' then
      raise exception 'An item is no longer available. If you already paid, contact Tas Made for help.' using errcode = 'PT409';
    end;
    select sum(i.unit_price * i.quantity) into subtotal
      from jsonb_to_recordset(items) i(unit_price numeric, quantity integer);
    if subtotal <> draft.subtotal then
      raise exception 'Your checkout total changed. If you already paid, contact Tas Made for help.' using errcode = 'PT409';
    end if;

    insert into public.orders(
      id, user_id, order_number, customer_name, customer_phone, customer_email, delivery_address,
      subtotal, delivery_charge, total_amount, stock_deducted, checkout_payment_method_id
    ) values (
      p_id, customer, 'TAS-' || upper(replace(p_id::text, '-', '')),
      draft.customer_name, draft.customer_phone, draft.customer_email,
      draft.delivery_address,
      subtotal, draft.delivery_charge, subtotal + draft.delivery_charge, true, draft.payment_method_id
    ) returning * into purchase;
    insert into public.order_items(order_id, product_id, custom_order_id, quantity, item_name, unit_price)
      select p_id, i.product_id, i.custom_order_id, i.quantity, i.item_name, i.unit_price
      from jsonb_to_recordset(items) i(product_id uuid, custom_order_id uuid, quantity integer, item_name text, unit_price numeric);
    update public.products p set stock = p.stock - i.quantity
      from public.order_items i where i.order_id = p_id and i.product_id = p.id;
    update public.custom_orders c set status = 'ordered'
      from public.order_items i where i.order_id = p_id and i.custom_order_id = c.id;
    delete from private.checkout_drafts where id = draft.id;
  end if;

  select * into strict method from public.payment_methods where id = purchase.checkout_payment_method_id;
  insert into public.payments(
    id, order_id, payment_method_id, provider, receiver_number, sender_number, transaction_id, amount
  ) values (
    p_submission_id, p_id, method.id, method.provider, method.account_number, p_sender, trx, purchase.total_amount
  );
  return p_submission_id;
end;
$$;

commit;
