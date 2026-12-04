begin;

create index users_normalized_email_idx on public.users (lower(email));

-- The signup form intentionally discloses only whether a customer email is registered.
create function public.customer_signup_email_exists(p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.users
    where length(btrim(p_email)) between 3 and 254
      and lower(email) = lower(btrim(p_email))
  );
$$;

revoke all on function public.customer_signup_email_exists(text) from public, anon, authenticated;
grant execute on function public.customer_signup_email_exists(text) to anon;

-- Recover incomplete registrations without altering an existing customer or admin.
create function public.customer_restore_signup_profile() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  identity auth.users%rowtype;
  customer_name text;
  customer_phone text;
begin
  if actor is null or not private.is_session_active() then return false; end if;

  select * into identity from auth.users where id = actor for update;
  if not found
    or identity.email is null
    or identity.email_confirmed_at is null
    or identity.raw_user_meta_data->>'customer_signup' is distinct from 'true'
    or exists (select 1 from public.admins where id = actor) then
    return false;
  end if;

  if exists (select 1 from public.users where id = actor) then
    return private.is_customer();
  end if;

  customer_name := btrim(coalesce(identity.raw_user_meta_data->>'name', ''));
  customer_phone := btrim(coalesce(identity.raw_user_meta_data->>'phone', ''));
  if length(customer_name) not between 1 and 160
    or customer_phone !~ '^\+?[0-9 ()-]{7,30}$'
    or length(regexp_replace(customer_phone, '[^0-9]', '', 'g')) not between 7 and 15
    or exists (select 1 from public.users where lower(email) = lower(identity.email)) then
    return false;
  end if;

  insert into public.users(id, name, email, phone)
  values (actor, customer_name, identity.email, customer_phone)
  on conflict do nothing;
  return private.is_customer();
end;
$$;

revoke all on function public.customer_restore_signup_profile() from public, anon, authenticated;
grant execute on function public.customer_restore_signup_profile() to authenticated;

commit;
