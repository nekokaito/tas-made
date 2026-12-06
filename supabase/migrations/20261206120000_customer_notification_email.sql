begin;

alter table public.users add column notification_email_enabled boolean not null default true;

create table private.customer_notification_email_queue (
  notification_id uuid primary key references public.notifications(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  email text not null,
  next_attempt_at timestamptz not null default clock_timestamp(),
  lease_id uuid,
  failed boolean not null default false,
  error text
);
create index customer_notification_email_due on private.customer_notification_email_queue
  (next_attempt_at, notification_id) where not failed;
create index customer_notification_email_recipient on private.customer_notification_email_queue (user_id);
alter table private.customer_notification_email_queue enable row level security;
revoke all on private.customer_notification_email_queue from public, anon, authenticated;

create function public.customer_save_notification_email(p_enabled boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_customer() then
    raise exception 'Customer access required.' using errcode = '42501';
  end if;
  if p_enabled is null then
    raise exception 'An email preference is required.' using errcode = '22023';
  end if;
  update public.users set notification_email_enabled = p_enabled
    where id = auth.uid() and not is_blocked;
  if not found then raise exception 'Customer access required.' using errcode = '42501'; end if;
  if not p_enabled then
    delete from private.customer_notification_email_queue where user_id = auth.uid() and not failed;
  end if;
  return p_enabled;
end;
$$;
revoke all on function public.customer_save_notification_email(boolean) from public, anon;
grant execute on function public.customer_save_notification_email(boolean) to authenticated;

create function private.enqueue_customer_notification_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Lock the preference while enqueuing so a concurrent opt-out can clear the job.
  insert into private.customer_notification_email_queue (notification_id, user_id, email)
  select new.id, u.id, a.email
  from public.users u join auth.users a on a.id = u.id
  where u.id = new.user_id and u.notification_email_enabled and not u.is_blocked
    and a.email_confirmed_at is not null and length(a.email) <= 254
    and a.email !~ '(^\.|\.\.)'
    and a.email ~* '^[a-z0-9_''.+-]*[a-z0-9_+-]@([a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$'
  for share of u;
  return new;
end;
$$;
revoke all on function private.enqueue_customer_notification_email() from public, anon, authenticated;
create trigger customer_notification_email_enqueue after insert on public.notifications
  for each row execute function private.enqueue_customer_notification_email();

create function public.customer_claim_notification_email() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare job private.customer_notification_email_queue%rowtype;
begin
  select * into job from private.customer_notification_email_queue
    where not failed and next_attempt_at <= clock_timestamp()
    order by next_attempt_at, notification_id limit 1 for update skip locked;
  if not found then return null; end if;

  if not exists (
    select 1 from public.users u join auth.users a on a.id = u.id
    where u.id = job.user_id and u.notification_email_enabled and not u.is_blocked
      and a.email = job.email and a.email_confirmed_at is not null
  ) then
    delete from private.customer_notification_email_queue where notification_id = job.notification_id;
    return null;
  end if;

  -- A lost Gmail response may already have resulted in delivery.
  if job.lease_id is not null then
    update private.customer_notification_email_queue
      set failed = true, lease_id = null, error = 'Gmail delivery could not be confirmed.'
      where notification_id = job.notification_id;
    return null;
  end if;

  update private.customer_notification_email_queue
    set lease_id = gen_random_uuid(), next_attempt_at = clock_timestamp() + interval '2 minutes'
    where notification_id = job.notification_id returning * into job;
  return (select jsonb_build_object(
    'id', n.id, 'leaseId', job.lease_id, 'email', job.email,
    'orderId', o.id, 'orderStatus', o.status, 'customOrderId', n.custom_order_id, 'title', n.title, 'message', n.message,
    'receiptAvailable', o.id is not null and private.order_has_verified_payment(o.id)
  ) from public.notifications n
    left join public.orders o on o.id = n.order_id and o.user_id = n.user_id
    where n.id = job.notification_id);
end;
$$;

create function public.customer_finish_notification_email(
  p_id uuid, p_lease_id uuid, p_outcome text, p_delay integer, p_error text
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_outcome is null or p_outcome not in ('sent', 'retry', 'uncertain', 'failed') then
    raise exception 'Invalid email outcome' using errcode = '22023';
  end if;
  if p_outcome = 'sent' then
    delete from private.customer_notification_email_queue where notification_id = p_id and lease_id = p_lease_id;
  else
    update private.customer_notification_email_queue
      set failed = p_outcome <> 'retry', lease_id = null, error = left(p_error, 200),
        next_attempt_at = clock_timestamp() + make_interval(secs => least(86400, greatest(60, p_delay)))
      where notification_id = p_id and lease_id = p_lease_id;
  end if;
  return found;
end;
$$;
revoke all on function public.customer_claim_notification_email(),
  public.customer_finish_notification_email(uuid, uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.customer_claim_notification_email(),
  public.customer_finish_notification_email(uuid, uuid, text, integer, text) to service_role;

create function private.schedule_customer_notification_email() returns void
language plpgsql set search_path = '' as $$
begin
  if to_regnamespace('cron') is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null
    or to_regclass('vault.decrypted_secrets') is null then
    return;
  end if;
  perform cron.schedule('customer-notification-email', '* * * * *', $job$
    select net.http_post(
      url := rtrim(site.decrypted_secret, '/') || '/api/internal/cms-notification-email?audience=customer',
      headers := jsonb_build_object('Authorization', 'Bearer ' || token.decrypted_secret),
      timeout_milliseconds := 25000
    )
    from vault.decrypted_secrets site cross join vault.decrypted_secrets token
    where site.name = 'cms_notification_email_site_url'
      and token.name = 'cms_notification_email_worker_secret'
      and exists (select 1 from private.customer_notification_email_queue
        where not failed and next_attempt_at <= now());
  $job$);
end;
$$;
revoke all on function private.schedule_customer_notification_email() from public, anon, authenticated;
select private.schedule_customer_notification_email();

commit;
