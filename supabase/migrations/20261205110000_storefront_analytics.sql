create table private.storefront_analytics_sessions (
  browser_id uuid primary key,
  session_id uuid not null,
  last_view_at timestamptz not null,
  window_started_at timestamptz not null,
  views_in_window integer not null
);

alter table private.storefront_analytics_sessions enable row level security;
revoke all on private.storefront_analytics_sessions from public, anon, authenticated;
create index storefront_analytics_sessions_last_view
  on private.storefront_analytics_sessions(last_view_at);

create function public.record_storefront_page_view(
  p_browser_id uuid, p_view_id uuid, p_page_path text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  visit_at timestamptz;
  browser_session private.storefront_analytics_sessions%rowtype;
begin
  if p_browser_id is null or p_view_id is null or p_page_path is null
    or octet_length(p_page_path) > 240
    or p_page_path !~ '^/([a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*)?$'
    or lower(p_page_path) ~ '^/(cms|api|auth|_next|_not-found)(/|$)' then
    raise exception 'Invalid storefront page view' using errcode = '22023';
  end if;

  if exists (select 1 from public.visitors where id = p_view_id) then
    return;
  end if;

  select * into browser_session from private.storefront_analytics_sessions
    where browser_id = p_browser_id for update;
  if not found then
    visit_at := clock_timestamp();
    insert into private.storefront_analytics_sessions
      (browser_id, session_id, last_view_at, window_started_at, views_in_window)
    values (p_browser_id, gen_random_uuid(), visit_at, visit_at, 0)
    on conflict (browser_id) do update set browser_id = excluded.browser_id
    returning * into browser_session;
  end if;
  visit_at := clock_timestamp();

  if browser_session.window_started_at <= visit_at - interval '1 minute' then
    browser_session.window_started_at := visit_at;
    browser_session.views_in_window := 0;
  end if;
  if browser_session.views_in_window >= 60 then
    return;
  end if;
  if browser_session.last_view_at <= visit_at - interval '30 minutes' then
    browser_session.session_id := gen_random_uuid();
  end if;

  insert into public.visitors (id, session_id, page_path, visited_at)
  values (p_view_id, browser_session.session_id::text, p_page_path, visit_at)
  on conflict (id) do nothing;
  if not found then
    return;
  end if;

  update private.storefront_analytics_sessions
    set session_id = browser_session.session_id,
        last_view_at = visit_at,
        window_started_at = browser_session.window_started_at,
        views_in_window = browser_session.views_in_window + 1
    where browser_id = p_browser_id;

  -- Retain the anonymous browser mapping only while it can continue a session.
  delete from private.storefront_analytics_sessions where browser_id in (
    select browser_id from private.storefront_analytics_sessions
    where last_view_at <= visit_at - interval '30 minutes'
    order by last_view_at
    limit 8
    for update skip locked
  );
end;
$$;

revoke all on function public.record_storefront_page_view(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.record_storefront_page_view(uuid, uuid, text) to anon;
