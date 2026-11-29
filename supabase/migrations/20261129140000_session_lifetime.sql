-- Refreshing an access token must not extend the original authentication time.
create function private.is_session_active() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(
    valid_methods and started_at > 0
    and started_at <= extract(epoch from now())
    and extract(epoch from now()) < started_at + 604800,
    false
  )
  from (
    select min(case when jsonb_typeof(method->'timestamp') = 'number'
      and method->>'timestamp' ~ '^[0-9]+$'
      then (method->>'timestamp')::numeric end) as started_at,
      bool_and(coalesce(jsonb_typeof(method->'timestamp') = 'number'
        and method->>'timestamp' ~ '^[0-9]+$', false)) as valid_methods
    from jsonb_array_elements(
      case when jsonb_typeof(auth.jwt()->'amr') = 'array'
        then auth.jwt()->'amr' else '[]'::jsonb end
    ) as method
  ) authentication;
$$;

alter policy admin_self on public.admins
  using (id = (select auth.uid()) and (select private.is_admin()))
  with check (id = (select auth.uid()) and (select private.is_admin()));

revoke all on function private.is_session_active() from public, anon;
grant execute on function private.is_session_active() to authenticated;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_session_active() and exists (
    select 1 from public.admins where id = (select auth.uid())
  );
$$;

create or replace function private.is_customer() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_session_active() and exists (
    select 1 from public.users where id = (select auth.uid()) and not is_blocked
  );
$$;
