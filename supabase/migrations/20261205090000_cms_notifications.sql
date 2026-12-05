create table public.cms_notifications (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.admins(id) on delete cascade,
  kind text not null check (kind in ('order', 'payment', 'custom_request', 'quote_response', 'customer', 'complaint')),
  record_id uuid not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);

create index cms_notifications_inbox on public.cms_notifications(admin_id, created_at desc, id desc);
create index cms_notifications_unread on public.cms_notifications(admin_id, kind, record_id) where not is_read;
alter table public.cms_notifications enable row level security;
revoke all on public.cms_notifications from public, anon, authenticated;
grant select, update(is_read) on public.cms_notifications to authenticated;
create policy cms_notifications_own on public.cms_notifications for select to authenticated
  using (admin_id = (select auth.uid()) and (select private.is_admin()));
create policy cms_notifications_mark_read on public.cms_notifications for update to authenticated
  using (admin_id = (select auth.uid()) and (select private.is_admin()))
  with check (admin_id = (select auth.uid()) and is_read and (select private.is_admin()));

create function public.cms_notification_summary() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'newest', (select to_jsonb(latest) from (
      select id, created_at, is_read from public.cms_notifications
      where admin_id = (select auth.uid())
      order by created_at desc, id desc limit 1
    ) latest),
    'counts', jsonb_build_object(
      'notifications', count(*),
      'orders', count(*) filter (where kind = 'order'),
      'custom-orders', count(*) filter (where kind = 'custom_request'),
      'payments', count(*) filter (where kind = 'payment')
    )
  )
  from public.cms_notifications
  where admin_id = (select auth.uid()) and not is_read;
$$;
revoke all on function public.cms_notification_summary() from public, anon;
grant execute on function public.cms_notification_summary() to authenticated;

create table public.customer_complaints (
  id uuid primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  message text not null check (length(btrim(message)) between 10 and 2000),
  created_at timestamptz not null default clock_timestamp()
);
create index customer_complaints_recent on public.customer_complaints(user_id, created_at desc);
alter table public.customer_complaints enable row level security;
revoke all on public.customer_complaints from public, anon, authenticated;

create function private.notify_cms() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  event_kind text;
  event_title text;
  event_message text;
  customer_name text;
  number text;
begin
  case tg_table_name
    when 'orders' then
      event_kind := 'order';
      event_title := 'New order';
      event_message := format('%s placed order %s.', new.customer_name, new.order_number);
    when 'payments' then
      select o.customer_name, o.order_number into customer_name, number
      from public.orders o where o.id = new.order_id;
      event_kind := 'payment';
      event_title := 'Payment submitted';
      event_message := format('%s submitted a payment for order %s. It is awaiting verification.', customer_name, number);
    when 'custom_orders' then
      select u.name into customer_name from public.users u where u.id = new.user_id;
      if tg_op = 'UPDATE' then
        event_kind := 'quote_response';
        event_title := case new.status when 'accepted' then 'Quote accepted' else 'Quote declined' end;
        event_message := format('%s %s the quote for “%s”.', customer_name, new.status, new.title);
      else
        event_kind := 'custom_request';
        event_title := case when new.is_product_request then 'New remake request' else 'New custom request' end;
        event_message := format('%s requested “%s”.', customer_name, new.title);
      end if;
    when 'users' then
      event_kind := 'customer';
      event_title := 'New customer';
      event_message := format('%s joined the store.', new.name);
    when 'customer_complaints' then
      select u.name into customer_name from public.users u where u.id = new.user_id;
      event_kind := 'complaint';
      event_title := format('Complaint from %s', customer_name);
      event_message := new.message;
  end case;

  insert into public.cms_notifications(admin_id, kind, record_id, title, message)
    select id, event_kind, new.id, event_title, event_message from public.admins;
  return new;
end;
$$;
revoke all on function private.notify_cms() from public, anon, authenticated;

create trigger cms_new_order after insert on public.orders
  for each row execute function private.notify_cms();
create trigger cms_new_payment after insert on public.payments
  for each row execute function private.notify_cms();
create trigger cms_new_custom_request after insert on public.custom_orders
  for each row execute function private.notify_cms();
create trigger cms_quote_response after update of status on public.custom_orders
  for each row when (old.status = 'quoted' and new.status in ('accepted', 'declined'))
  execute function private.notify_cms();
create trigger cms_new_customer after insert on public.users
  for each row execute function private.notify_cms();
create trigger cms_new_complaint after insert on public.customer_complaints
  for each row execute function private.notify_cms();

create function public.customer_submit_complaint(p_id uuid, p_message text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  customer_id uuid := (select auth.uid());
  complaint text := btrim(p_message, E' \t\r\n');
begin
  if not private.is_customer() then
    raise exception 'Customer access required' using errcode = '42501';
  end if;
  if p_id is null or complaint is null or length(complaint) not between 10 and 2000 then
    raise exception 'Enter a complaint between 10 and 2,000 characters' using errcode = '22023';
  end if;
  -- Serialize submissions from the same customer so retries and the cooldown are atomic.
  perform pg_advisory_xact_lock(hashtext('customer_complaints'), hashtext(customer_id::text));
  if exists (select 1 from public.customer_complaints where id = p_id and user_id = customer_id and message = complaint) then
    return p_id;
  end if;
  if exists (
    select 1 from public.customer_complaints
    where user_id = customer_id and created_at > clock_timestamp() - interval '1 minute'
  ) then
    raise exception 'Please wait a minute before sending another complaint' using errcode = 'P0429';
  end if;
  insert into public.customer_complaints(id, user_id, message) values (p_id, customer_id, complaint);
  return p_id;
end;
$$;
revoke all on function public.customer_submit_complaint(uuid, text) from public, anon;
grant execute on function public.customer_submit_complaint(uuid, text) to authenticated;

do $$
begin
  if exists (select from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.cms_notifications;
  end if;
end;
$$;
