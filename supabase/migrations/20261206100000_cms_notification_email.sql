begin;

create table private.cms_notification_email_settings (
  admin_id uuid primary key references public.admins(id) on delete cascade,
  email text check (length(email) <= 254 and email !~ '(^\.|\.\.)'
    and email ~* '^[a-z0-9_''.+-]*[a-z0-9_+-]@([a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$'),
  last_sent_at timestamptz
);

create table private.cms_notification_email_queue (
  notification_id uuid primary key references public.cms_notifications(id) on delete cascade,
  admin_id uuid not null references private.cms_notification_email_settings(admin_id) on delete cascade,
  next_attempt_at timestamptz not null default clock_timestamp(),
  lease_id uuid,
  leased_at timestamptz,
  uncertain_since timestamptz,
  error text,
  failed boolean not null default false
);
create index cms_notification_email_due
  on private.cms_notification_email_queue(next_attempt_at, notification_id) where not failed;
create index cms_notification_email_by_admin
  on private.cms_notification_email_queue(admin_id);
alter table private.cms_notification_email_settings enable row level security;
alter table private.cms_notification_email_queue enable row level security;
revoke all on private.cms_notification_email_settings, private.cms_notification_email_queue
  from public, anon, authenticated;

create function public.cms_notification_email_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  owner_id uuid := private.require_admin();
  settings private.cms_notification_email_settings%rowtype;
begin
  select * into settings from private.cms_notification_email_settings where admin_id = owner_id;
  return jsonb_build_object(
    'email', settings.email,
    'lastSentAt', settings.last_sent_at,
    'pending', count(*) filter (where not q.failed),
    'failed', count(*) filter (where q.failed),
    'lastError', (array_agg(q.error order by q.next_attempt_at desc) filter (where q.error is not null))[1]
  ) from private.cms_notification_email_queue q where q.admin_id = owner_id;
end;
$$;
revoke all on function public.cms_notification_email_settings() from public, anon;
grant execute on function public.cms_notification_email_settings() to authenticated;

create function public.cms_save_notification_email(p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := private.require_admin();
begin
  insert into private.cms_notification_email_settings (admin_id, email)
  values (owner_id, p_email)
  on conflict (admin_id) do update set email = excluded.email, last_sent_at = null
  where cms_notification_email_settings.email is distinct from excluded.email;
  if found then
    -- Jobs from the former address must never be picked up for the new address.
    delete from private.cms_notification_email_queue where admin_id = owner_id;
  end if;
  return public.cms_notification_email_settings();
end;
$$;
revoke all on function public.cms_save_notification_email(text) from public, anon;
grant execute on function public.cms_save_notification_email(text) to authenticated;

create function private.enqueue_cms_notification_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from private.cms_notification_email_settings
    where admin_id = new.admin_id and email is not null for share;
  if found then
    insert into private.cms_notification_email_queue (notification_id, admin_id)
    values (new.id, new.admin_id);
  end if;
  return new;
end;
$$;
revoke all on function private.enqueue_cms_notification_email() from public, anon, authenticated;
create trigger cms_notification_email_enqueue after insert on public.cms_notifications
  for each row execute function private.enqueue_cms_notification_email();

create function public.cms_claim_notification_email() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  job private.cms_notification_email_queue%rowtype;
  destination text;
begin
  select * into job from private.cms_notification_email_queue
    where not failed and next_attempt_at <= clock_timestamp()
    order by next_attempt_at, notification_id limit 1 for update skip locked;
  if not found then return null; end if;

  update private.cms_notification_email_queue
    set uncertain_since = coalesce(uncertain_since, leased_at)
    where notification_id = job.notification_id returning * into job;
  -- Do not resend outside the provider's 24-hour deduplication window if an
  -- earlier request might have been accepted.
  if job.uncertain_since < clock_timestamp() - interval '23 hours' then
    update private.cms_notification_email_queue
      set failed = true, lease_id = null, leased_at = null,
          error = 'The email provider could not confirm delivery.'
      where notification_id = job.notification_id;
    return null;
  end if;

  update private.cms_notification_email_queue
    set lease_id = gen_random_uuid(), leased_at = clock_timestamp(),
        next_attempt_at = clock_timestamp() + interval '2 minutes'
    where notification_id = job.notification_id returning * into job;
  select email into destination from private.cms_notification_email_settings
    where admin_id = job.admin_id;
  return (select jsonb_build_object(
    'id', n.id, 'leaseId', job.lease_id, 'email', destination,
    'kind', n.kind, 'recordId', n.record_id, 'title', n.title, 'message', n.message
  ) from public.cms_notifications n where n.id = job.notification_id);
end;
$$;
revoke all on function public.cms_claim_notification_email() from public, anon, authenticated;
grant execute on function public.cms_claim_notification_email() to service_role;

create function public.cms_finish_notification_email(
  p_id uuid, p_lease_id uuid, p_outcome text, p_delay integer, p_error text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
begin
  if p_outcome is null or p_outcome not in ('sent', 'retry', 'uncertain', 'failed') then
    raise exception 'Invalid email outcome' using errcode = '22023';
  end if;
  if p_outcome = 'sent' then
    -- Match the settings-to-queue lock order used when the address changes.
    select s.admin_id into owner_id from private.cms_notification_email_settings s
      join private.cms_notification_email_queue q on q.admin_id = s.admin_id
      where q.notification_id = p_id and q.lease_id = p_lease_id for update of s;
    if not found then return false; end if;
    delete from private.cms_notification_email_queue
      where notification_id = p_id and lease_id = p_lease_id;
    if not found then return false; end if;
    update private.cms_notification_email_settings set last_sent_at = clock_timestamp()
      where admin_id = owner_id;
  else
    update private.cms_notification_email_queue
      set failed = p_outcome = 'failed',
          uncertain_since = case when p_outcome = 'uncertain'
            then coalesce(uncertain_since, leased_at) else uncertain_since end,
          lease_id = null, leased_at = null, error = left(p_error, 200),
          next_attempt_at = clock_timestamp() + make_interval(secs => least(86400, greatest(60, p_delay)))
      where notification_id = p_id and lease_id = p_lease_id;
    if not found then return false; end if;
  end if;
  return true;
end;
$$;
revoke all on function public.cms_finish_notification_email(uuid, uuid, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.cms_finish_notification_email(uuid, uuid, text, integer, text) to service_role;

commit;
