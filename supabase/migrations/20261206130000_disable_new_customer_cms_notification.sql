begin;

drop trigger if exists cms_new_customer on public.users;

create or replace function private.notify_cms() returns trigger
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

commit;
