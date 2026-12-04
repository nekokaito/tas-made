begin;

-- Supabase creates this identity from Google's verified OAuth claims.
create function private.provision_google_customer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  identity_email text;
  provider_email text := new.identity_data->>'email';
  customer_name text := nullif(btrim(new.identity_data->>'name'), '');
begin
  -- Use the same row lock as admin/customer membership provisioning.
  select email into identity_email from auth.users where id = new.user_id for update;
  if exists (select 1 from public.admins where id = new.user_id) then
    raise exception 'Google sign-in is available for customer accounts only' using errcode = '42501';
  end if;

  if new.identity_data->>'email_verified' is distinct from 'true'
    or nullif(btrim(provider_email), '') is null
    or lower(provider_email) is distinct from lower(identity_email) then
    raise exception 'A verified Google email matching the account is required' using errcode = '23514';
  end if;

  insert into public.users(id, name, email)
  values(new.user_id, left(coalesce(customer_name, split_part(identity_email, '@', 1)), 160), identity_email)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.provision_google_customer() from public, anon, authenticated;

create trigger provision_google_customer
  after insert on auth.identities
  for each row when (new.provider = 'google')
  execute function private.provision_google_customer();

commit;
