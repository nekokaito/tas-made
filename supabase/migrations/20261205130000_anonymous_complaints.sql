alter table public.customer_complaints
  alter column user_id drop not null,
  drop constraint customer_complaints_user_id_fkey,
  add constraint customer_complaints_user_id_fkey
    foreign key (user_id) references public.users(id) on delete set null;

create index customer_complaints_inbox on public.customer_complaints(created_at desc, id desc);
grant select (id, message, created_at) on public.customer_complaints to authenticated;
create policy customer_complaints_admin_read on public.customer_complaints
  for select to authenticated using ((select private.is_admin()));

create function private.notify_cms_complaint() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.cms_notifications(admin_id, kind, record_id, title, message)
    select id, 'complaint', new.id, 'Complaint from Anonymous', new.message
    from public.admins;
  return new;
end;
$$;
revoke all on function private.notify_cms_complaint() from public, anon, authenticated;

drop trigger cms_new_complaint on public.customer_complaints;
create trigger cms_new_complaint after insert on public.customer_complaints
  for each row execute function private.notify_cms_complaint();

update public.cms_notifications set title = 'Complaint from Anonymous'
  where kind = 'complaint';

create or replace function public.customer_submit_complaint(p_id uuid, p_message text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  customer_id uuid := (select auth.uid());
  complaint text := btrim(p_message, E' \t\r\n');
begin
  if customer_id is not null and not private.is_customer() then
    raise exception 'Customer access required' using errcode = '42501';
  end if;
  if p_id is null or complaint is null or length(complaint) not between 10 and 2000 then
    raise exception 'Enter a complaint between 10 and 2,000 characters' using errcode = '22023';
  end if;

  -- Serialize cooldown checks and make retries safe, including simultaneous guest submissions.
  perform pg_advisory_xact_lock(hashtext('customer_complaints'), hashtext(coalesce(customer_id::text, 'guest')));
  if exists (
    select 1 from public.customer_complaints
    where id = p_id and user_id is not distinct from customer_id and message = complaint
  ) then
    return p_id;
  end if;

  if customer_id is null then
    -- Guests share a bounded intake because they have no verified identity.
    if (select count(*) from public.customer_complaints
        where user_id is null and created_at > clock_timestamp() - interval '1 minute') >= 12 then
      raise exception 'Please wait a minute before sending another complaint' using errcode = 'P0429';
    end if;
  elsif exists (
    select 1 from public.customer_complaints
    where user_id = customer_id and created_at > clock_timestamp() - interval '1 minute'
  ) then
    raise exception 'Please wait a minute before sending another complaint' using errcode = 'P0429';
  end if;

  insert into public.customer_complaints(id, user_id, message) values (p_id, customer_id, complaint);
  return p_id;
end;
$$;
grant execute on function public.customer_submit_complaint(uuid, text) to anon, authenticated;
