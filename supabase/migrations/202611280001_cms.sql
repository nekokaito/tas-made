-- Initial CMS contract. Review against an existing database before applying.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.admins (
  id uuid primary key references auth.users(id), name text not null check (length(trim(name)) between 1 and 160),
  email text not null unique, phone text, image_url text, image_public_id text,
  created_at timestamptz not null default now()
);
create table public.users (
  id uuid primary key references auth.users(id), name text not null, email text not null unique,
  phone text, image_url text, image_public_id text, is_blocked boolean not null default false,
  block_reason text, blocked_by uuid references public.admins(id), blocked_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (not is_blocked or (length(trim(block_reason)) > 0 and blocked_by is not null and blocked_at is not null))
);
create table public.categories (
  id uuid primary key default gen_random_uuid(), name text not null unique check (length(trim(name)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(), category_id uuid not null references public.categories(id),
  created_by uuid not null references public.admins(id), name text not null check (length(trim(name)) between 1 and 160),
  slug text not null unique, image_url text not null, image_public_id text not null,
  description text not null default '', tags text[] not null default '{}', bestseller boolean not null default false,
  stock integer not null default 0 check (stock >= 0), price numeric(10,2) not null check (price >= 0),
  is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.favorites (
  user_id uuid not null references public.users(id), product_id uuid not null references public.products(id),
  created_at timestamptz not null default now(), primary key(user_id, product_id)
);
create table public.carts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique references public.users(id),
  updated_at timestamptz not null default now()
);
create table public.custom_orders (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id),
  admin_id uuid references public.admins(id), reference_product_id uuid references public.products(id),
  title text not null, description text not null, reference_image_url text, reference_image_public_id text,
  quoted_price numeric(10,2) check (quoted_price >= 0),
  status text not null default 'pending' check (status in ('pending','quoted','rejected','accepted','declined','ordered')),
  admin_note text, created_at timestamptz not null default now(), reviewed_at timestamptz,
  accepted_at timestamptz, updated_at timestamptz not null default now(),
  check (status not in ('quoted','accepted','ordered') or quoted_price is not null)
);
create table public.cart_items (
  id uuid primary key default gen_random_uuid(), cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid references public.products(id), custom_order_id uuid references public.custom_orders(id),
  quantity integer not null check (quantity > 0), created_at timestamptz not null default now(),
  check (num_nonnulls(product_id, custom_order_id) = 1), check (custom_order_id is null or quantity = 1),
  unique(cart_id, product_id), unique(custom_order_id)
);
create table public.orders (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id), admin_id uuid references public.admins(id),
  order_number text not null unique, customer_name text not null, customer_phone text not null, delivery_address text not null,
  subtotal numeric(10,2) not null check (subtotal >= 0), delivery_charge numeric(10,2) not null check (delivery_charge >= 0),
  total_amount numeric(10,2) not null check (total_amount = subtotal + delivery_charge),
  status text not null default 'pending' check (status in ('pending','completed','not_completed')), status_reason text,
  -- A future checkout must set stock_deducted in the SAME transaction as deduction.
  -- Existing/imported orders default to false; the CMS must not invent reservations.
  stock_deducted boolean not null default false, stock_released boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (status <> 'not_completed' or length(trim(status_reason)) > 0),
  check (not stock_released or stock_deducted)
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
  product_id uuid references public.products(id), custom_order_id uuid unique references public.custom_orders(id),
  item_name text not null, quantity integer not null check (quantity > 0), unit_price numeric(10,2) not null check (unit_price >= 0),
  check (num_nonnulls(product_id, custom_order_id) = 1), check (custom_order_id is null or quantity = 1)
);
create table public.payment_methods (
  id uuid primary key default gen_random_uuid(), created_by uuid not null references public.admins(id),
  provider text not null check (provider in ('bkash','nagad')), account_name text not null,
  account_number text not null check (account_number ~ '^01[3-9][0-9]{8}$'),
  account_type text not null check (account_type in ('merchant','business')), is_active boolean not null default true,
  created_at timestamptz not null default now(), unique(provider, account_number)
);
create table public.payments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
  payment_method_id uuid not null references public.payment_methods(id), verified_by uuid references public.admins(id),
  provider text not null check (provider in ('bkash','nagad')), receiver_number text not null, sender_number text not null,
  transaction_id text not null check (length(trim(transaction_id)) between 1 and 100), amount numeric(10,2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','verified','rejected')), rejection_reason text,
  created_at timestamptz not null default now(), verified_at timestamptz,
  check (status <> 'rejected' or length(trim(rejection_reason)) > 0),
  check (status <> 'verified' or (verified_at is not null and verified_by is not null))
);
create unique index payments_verified_order on public.payments(order_id) where status = 'verified';
create unique index payments_verified_transaction on public.payments(provider, upper(trim(transaction_id))) where status = 'verified';
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id),
  order_id uuid references public.orders(id), custom_order_id uuid references public.custom_orders(id), payment_id uuid references public.payments(id),
  title text not null, message text not null, is_read boolean not null default false, created_at timestamptz not null default now()
);
create table public.visitors (
  id uuid primary key default gen_random_uuid(), user_id uuid references public.users(id), session_id text not null,
  page_path text not null, visited_at timestamptz not null default now()
);

create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where id = (select auth.uid()));
$$;
create function private.is_customer() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.users where id = (select auth.uid()) and not is_blocked);
$$;
create function private.require_admin() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '28000'; end if;
  if not private.is_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  return auth.uid();
end; $$;

-- Serialize account provisioning using the shared auth row, including concurrent inserts.
create function private.account_membership() returns trigger language plpgsql security definer set search_path = '' as $$
declare identity_email text;
begin
  select email into identity_email from auth.users where id = new.id for update;
  if identity_email is null then raise exception 'Auth identity with email required'; end if;
  if (tg_table_name = 'admins' and exists(select 1 from public.users where id = new.id))
     or (tg_table_name = 'users' and exists(select 1 from public.admins where id = new.id)) then
    raise exception 'An identity cannot be both an admin and a customer' using errcode = '23514';
  end if;
  new.email := identity_email;
  return new;
end; $$;
create trigger admin_membership before insert or update of id,email on public.admins for each row execute function private.account_membership();
create trigger user_membership before insert or update of id,email on public.users for each row execute function private.account_membership();
create function private.sync_email() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.admins set email = new.email where id = new.id;
  update public.users set email = new.email where id = new.id;
  return new;
end; $$;
create trigger cms_auth_email after update of email on auth.users for each row when (old.email is distinct from new.email) execute function private.sync_email();

create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end; $$;
do $$ declare tab text; begin
  foreach tab in array array['users','products','carts','custom_orders','orders'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()',tab);
  end loop;
end; $$;

-- Defaults deny ALL customer writes until customer workflows are implemented.
-- The CMS cannot provision accounts through the browser or Data API.
do $$ declare tab text; begin
  foreach tab in array array['admins','users','categories','products','favorites','carts','cart_items','custom_orders','orders','order_items','payment_methods','payments','notifications','visitors'] loop
    execute format('alter table public.%I enable row level security',tab);
    execute format('revoke all on public.%I from anon, authenticated',tab);
    execute format('grant select on public.%I to authenticated',tab);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select private.is_admin()))',tab);
  end loop;
end; $$;
grant select on public.products, public.categories to anon;
create policy product_browse on public.products for select to anon, authenticated using (is_active);
create policy category_browse on public.categories for select to anon, authenticated using (true);
create policy customer_self on public.users for select to authenticated using (id = (select auth.uid()) and (select private.is_customer()));
create policy admin_self on public.admins for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant update(name, phone) on public.admins to authenticated;

-- All CMS writes use checked functions, including product/image replacement.
create function public.cms_save_category(p_id uuid, p_name text, p_slug text) returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  perform private.require_admin();
  if p_id is null then
    insert into public.categories(name,slug) values(trim(p_name),p_slug) returning id into result;
  else
    update public.categories set name=trim(p_name), slug=p_slug where id=p_id returning id into result;
    if result is null then raise exception 'Category not found' using errcode='P0002'; end if;
  end if;
  return result;
end; $$;
create function public.cms_delete_category(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from public.categories where id=p_id;
  if not found then raise exception 'Category not found' using errcode='P0002'; end if;
end; $$;

create function public.cms_save_product(p_id uuid, p_expected timestamptz, p_data jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.require_admin(); result uuid; current_product public.products;
begin
  if p_id is not null then
    select * into current_product from public.products where id=p_id for update;
    if not found then raise exception 'Product not found' using errcode='P0002'; end if;
    if p_expected is null or current_product.updated_at <> p_expected then raise exception 'Product changed. Reload and retry.' using errcode='40001'; end if;
  end if;
  if p_id is null then
    insert into public.products(category_id,created_by,name,slug,image_url,image_public_id,description,tags,bestseller,stock,price,is_active)
    values((p_data->>'category_id')::uuid,actor,p_data->>'name',p_data->>'slug',p_data->>'image_url',p_data->>'image_public_id',
      coalesce(p_data->>'description',''),array(select jsonb_array_elements_text(p_data->'tags')),
      (p_data->>'bestseller')::boolean,(p_data->>'stock')::integer,(p_data->>'price')::numeric,(p_data->>'is_active')::boolean)
    returning id into result;
  else
    update public.products set category_id=(p_data->>'category_id')::uuid,name=p_data->>'name',
      image_url=coalesce(p_data->>'image_url',image_url),image_public_id=coalesce(p_data->>'image_public_id',image_public_id),
      description=p_data->>'description', tags=array(select jsonb_array_elements_text(p_data->'tags')),
      bestseller=(p_data->>'bestseller')::boolean,stock=(p_data->>'stock')::integer,price=(p_data->>'price')::numeric,
      is_active=(p_data->>'is_active')::boolean where id=p_id returning id into result;
    -- Preserve the original slug and creator.
  end if;
  return result;
end; $$;

create function public.cms_block_customer(p_id uuid, p_blocked boolean, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.require_admin();
begin
  if p_blocked and coalesce(length(trim(p_reason)),0)=0 then raise exception 'A reason is required' using errcode='23514'; end if;
  update public.users set is_blocked=p_blocked,block_reason=case when p_blocked then trim(p_reason) end,
    blocked_by=case when p_blocked then actor end,blocked_at=case when p_blocked then now() end where id=p_id;
  if not found then raise exception 'Customer not found' using errcode='P0002'; end if;
end; $$;

create function public.cms_review_request(p_id uuid, p_status text, p_price numeric, p_note text) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.require_admin(); item public.custom_orders;
begin
  select * into item from public.custom_orders where id=p_id for update;
  if not found then raise exception 'Request not found' using errcode='P0002'; end if;
  if item.status <> 'pending' then raise exception 'Request already reviewed. Reload.' using errcode='40001'; end if;
  if p_status not in ('quoted','rejected') or p_status is null then raise exception 'Invalid review status' using errcode='23514'; end if;
  if p_status='quoted' and (p_price is null or p_price<0 or p_price<>round(p_price,2)) then raise exception 'A valid quote is required' using errcode='23514'; end if;
  if p_status='rejected' and coalesce(length(trim(p_note)),0)=0 then raise exception 'A rejection reason is required' using errcode='23514'; end if;
  update public.custom_orders set status=p_status,quoted_price=case when p_status='quoted' then p_price end,
    admin_note=nullif(trim(p_note),''),admin_id=actor,reviewed_at=now() where id=p_id;
  insert into public.notifications(user_id,custom_order_id,title,message) values(item.user_id,p_id,
    case when p_status='quoted' then 'Your custom quote is ready' else 'Custom request rejected' end,
    case when p_status='quoted' then 'Please review and accept your quote before ordering.' else trim(p_note) end);
end; $$;

create function public.cms_review_payment(p_id uuid, p_status text, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.require_admin(); item public.payments; purchase public.orders;
begin
  -- Resolve order first; all payment/order operations use order -> payment lock order.
  select o.* into purchase from public.orders o join public.payments p on p.order_id=o.id where p.id=p_id for update of o;
  if not found then raise exception 'Payment not found' using errcode='P0002'; end if;
  select * into item from public.payments where id=p_id for update;
  if item.status <> 'pending' then raise exception 'Payment already reviewed. Reload.' using errcode='40001'; end if;
  if p_status is null or p_status not in ('verified','rejected') then raise exception 'Invalid payment status' using errcode='23514'; end if;
  if p_status='verified' then
    if purchase.status<>'pending' or item.amount<>purchase.total_amount then raise exception 'Payment must match a pending order total' using errcode='23514'; end if;
    if exists(select 1 from public.payments where order_id=item.order_id and status='verified') then raise exception 'Order already paid' using errcode='23505'; end if;
  elsif coalesce(length(trim(p_reason)),0)=0 then raise exception 'A rejection reason is required' using errcode='23514';
  end if;
  update public.payments set status=p_status,verified_by=actor,verified_at=now(),
    rejection_reason=case when p_status='rejected' then trim(p_reason) end where id=p_id;
  insert into public.notifications(user_id,order_id,payment_id,title,message) values(purchase.user_id,purchase.id,p_id,
    case when p_status='verified' then 'Payment verified' else 'Payment rejected' end,
    case when p_status='verified' then 'Your payment has been independently verified.' else trim(p_reason) end);
end; $$;

create function public.cms_set_order_status(p_id uuid, p_status text, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.require_admin(); purchase public.orders;
begin
  select * into purchase from public.orders where id=p_id for update;
  if not found then raise exception 'Order not found' using errcode='P0002'; end if;
  if purchase.status <> 'pending' then raise exception 'Order already closed. Reload.' using errcode='40001'; end if;
  if p_status is null or p_status not in ('completed','not_completed') then raise exception 'Invalid order status' using errcode='23514'; end if;
  if p_status='completed' and not exists(select 1 from public.payments where order_id=p_id and status='verified' and amount=purchase.total_amount) then
    raise exception 'Full verified payment is required' using errcode='23514';
  end if;
  if p_status='not_completed' and coalesce(length(trim(p_reason)),0)=0 then raise exception 'A reason is required' using errcode='23514'; end if;
  if p_status='not_completed' and purchase.stock_deducted and not purchase.stock_released then
    -- Stable product lock order avoids deadlocks between multi-product orders.
    perform p.id from public.products p where p.id in (select product_id from public.order_items where order_id=p_id) order by p.id for update;
    update public.products p set stock=p.stock+i.quantity from
      (select product_id,sum(quantity)::integer quantity from public.order_items where order_id=p_id and product_id is not null group by product_id) i where p.id=i.product_id;
  end if;
  update public.orders set status=p_status, status_reason=case when p_status='not_completed' then trim(p_reason) end,admin_id=actor,
    stock_released=stock_released or (p_status='not_completed' and stock_deducted) where id=p_id;
  insert into public.notifications(user_id,order_id,title,message) values(purchase.user_id,p_id,
    case when p_status='completed' then 'Order completed' else 'Order not completed' end,
    case when p_status='completed' then 'Your order '||purchase.order_number||' is complete.' else trim(p_reason) end);
end; $$;

create function public.cms_save_payment_method(p_id uuid,p_provider text,p_name text,p_number text,p_type text,p_active boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.require_admin(); result uuid;
begin
  if p_id is null then
    insert into public.payment_methods(created_by,provider,account_name,account_number,account_type,is_active)
    values(actor,p_provider,trim(p_name),p_number,p_type,p_active) returning id into result;
  else
    -- Account identifiers are immutable. Deactivate and create a new receiving account.
    update public.payment_methods set account_name=trim(p_name),is_active=p_active
    where id=p_id and provider=p_provider and account_number=p_number and account_type=p_type returning id into result;
    if result is null then raise exception 'Account identifiers cannot change. Create a new account.' using errcode='23514'; end if;
  end if;
  return result;
end; $$;

-- Snapshot the receiver/provider on submission; account edits cannot change history.
create function private.payment_snapshot() returns trigger language plpgsql security definer set search_path = '' as $$
declare method public.payment_methods;
begin
  select * into method from public.payment_methods where id=new.payment_method_id and is_active for share;
  if not found then raise exception 'Active receiving account required' using errcode='23514'; end if;
  new.provider:=method.provider; new.receiver_number:=method.account_number;
  new.transaction_id:=upper(trim(new.transaction_id)); return new;
end; $$;
create trigger payment_snapshot before insert on public.payments for each row execute function private.payment_snapshot();

-- Prevent unsafe deletion even by operational imports. Archive in the CMS instead.
-- Foreign keys deliberately restrict deletion of referenced products and accounts.
create index products_category on public.products(category_id);
create index products_created on public.products(created_at desc);
create index products_tags on public.products using gin(tags);
create index users_created on public.users(created_at desc);
create index custom_orders_customer on public.custom_orders(user_id);
create index custom_orders_status on public.custom_orders(status,created_at desc);
create index orders_customer on public.orders(user_id,created_at desc);
create index orders_status on public.orders(status,created_at desc);
create index order_items_order on public.order_items(order_id);
create index order_items_product on public.order_items(product_id);
create index payments_order on public.payments(order_id);
create index payments_status on public.payments(status,created_at desc);
create index notifications_customer on public.notifications(user_id,created_at desc);
create index visitors_date on public.visitors(visited_at);
create index visitors_session on public.visitors(session_id,visited_at);

create function public.cms_dashboard(p_from timestamptz,p_to timestamptz) returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.require_admin();
  if p_from is null or p_to is null or p_from>=p_to or p_to-p_from>interval '366 days' then raise exception 'Select a date range up to 366 days' using errcode='23514'; end if;
  select jsonb_build_object(
    'customers',(select count(*) from public.users),
    'active_products',(select count(*) from public.products where is_active),
    'pending_orders',(select count(*) from public.orders where status='pending'),
    'completed_orders',(select count(*) from public.orders where status='completed'),
    'not_completed_orders',(select count(*) from public.orders where status='not_completed'),
    'pending_requests',(select count(*) from public.custom_orders where status='pending'),
    'pending_payments',(select count(*) from public.payments where status='pending'),
    'paid_unsuccessful_orders',(select count(*) from public.orders o where status='not_completed' and exists(select 1 from public.payments p where p.order_id=o.id and p.status='verified')),
    'page_views',(select count(*) from public.visitors where visited_at>=p_from and visited_at<p_to),
    'sessions',(select count(distinct session_id) from public.visitors where visited_at>=p_from and visited_at<p_to),
    'verified_gross_receipts',(select coalesce(sum(amount),0) from public.payments where status='verified' and verified_at>=p_from and verified_at<p_to)
  ) into result;
  return result;
end; $$;

-- No function receives default public EXECUTE. Only named CMS entry points are exposed.
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(),private.is_customer() to authenticated;
do $$ declare fn record; begin
  for fn in select oid::regprocedure signature from pg_proc where pronamespace='public'::regnamespace and proname like 'cms_%' loop
    execute format('revoke all on function %s from public, anon, authenticated',fn.signature);
    execute format('grant execute on function %s to authenticated',fn.signature);
  end loop;
end; $$;
commit;
