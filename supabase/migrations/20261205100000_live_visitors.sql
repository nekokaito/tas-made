create table private.live_visitor_sessions (
  session_id uuid primary key,
  last_seen_at timestamptz not null
);

alter table private.live_visitor_sessions enable row level security;
revoke all on private.live_visitor_sessions from public, anon, authenticated;
create index live_visitor_sessions_last_seen on private.live_visitor_sessions(last_seen_at);

create function public.record_storefront_presence(p_session_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  seen_at timestamptz := statement_timestamp();
begin
  if p_session_id is null then
    raise exception 'A browser session ID is required' using errcode = '22023';
  end if;

  -- A shared ID means rapid reloads and duplicate tabs cannot multiply writes.
  if exists (
    select 1 from private.live_visitor_sessions
    where session_id = p_session_id and last_seen_at > seen_at - interval '10 seconds'
  ) then
    return;
  end if;

  insert into private.live_visitor_sessions as visitor (session_id, last_seen_at)
  values (p_session_id, seen_at)
  on conflict (session_id) do update set last_seen_at = excluded.last_seen_at
    where visitor.last_seen_at <= excluded.last_seen_at - interval '10 seconds';

  -- Reclaim a bounded batch as traffic arrives, without needing a cleanup job.
  if found then
    delete from private.live_visitor_sessions
    where session_id in (
      select session_id from private.live_visitor_sessions
      where last_seen_at < seen_at - interval '5 minutes'
      order by last_seen_at
      limit 8
      for update skip locked
    );
  end if;
end;
$$;

create function public.cms_live_visitor_count() returns bigint
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (
    select count(*) from private.live_visitor_sessions
    where last_seen_at >= statement_timestamp() - interval '45 seconds'
  );
end;
$$;

revoke all on function public.record_storefront_presence(uuid) from public, anon, authenticated;
grant execute on function public.record_storefront_presence(uuid) to anon;
revoke all on function public.cms_live_visitor_count() from public, anon, authenticated;
grant execute on function public.cms_live_visitor_count() to authenticated;
