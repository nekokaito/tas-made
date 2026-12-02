begin;

create policy customer_notifications_read on public.notifications for select to authenticated
using (user_id = (select auth.uid()) and (select private.is_customer()));

grant update(is_read) on public.notifications to authenticated;
create policy customer_notifications_clear on public.notifications for update to authenticated
using (user_id = (select auth.uid()) and (select private.is_customer()) and not is_read)
with check (user_id = (select auth.uid()) and (select private.is_customer()) and is_read);

-- CMS review functions already record quote, rejection and terminal order/payment events.
create function private.notify_request_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,custom_order_id,title,message)
  values(new.user_id,new.id,case new.status
    when 'pending' then 'Custom request pending'
    when 'accepted' then 'You accepted the quote'
    when 'declined' then 'You declined the quote'
    when 'ordered' then 'Custom request ordered' end,
    case new.status when 'pending' then new.title || ' is awaiting review.' else new.title end);
  return new;
end; $$;
create trigger request_received after insert on public.custom_orders for each row
when (new.status = 'pending') execute function private.notify_request_activity();
create trigger quote_decision after update of status on public.custom_orders for each row
when (old.status is distinct from new.status and new.status in ('accepted','declined','ordered'))
execute function private.notify_request_activity();

create function private.notify_order_placed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,order_id,title,message)
  values(new.user_id,new.id,'Order placed','We received order ' || new.order_number || '.');
  return new;
end; $$;
create trigger order_placed after insert on public.orders for each row execute function private.notify_order_placed();

create function private.notify_payment_submitted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,order_id,payment_id,title,message)
  select user_id,id,new.id,'Payment pending review','Your payment for order ' || order_number || ' is awaiting verification.'
  from public.orders where id=new.order_id;
  return new;
end; $$;
create trigger payment_submitted after insert on public.payments for each row
when (new.status='pending') execute function private.notify_payment_submitted();

revoke all on function private.notify_request_activity(), private.notify_order_placed(), private.notify_payment_submitted() from public, anon, authenticated;

do $$ begin
  if exists (select from pg_publication where pubname='supabase_realtime' and not puballtables)
     and not exists (select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end; $$;

commit;
