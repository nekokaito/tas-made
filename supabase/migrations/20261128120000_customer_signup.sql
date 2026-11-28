begin;

-- Provision only explicitly requested customer registrations. Trusted admin
-- provisioning without this marker keeps using the existing operational flow.
create function private.provision_customer_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare customer_name text; customer_phone text;
begin
  if new.raw_user_meta_data->>'customer_signup' is distinct from 'true' then
    return new;
  end if;
  customer_name := trim(coalesce(new.raw_user_meta_data->>'name',''));
  customer_phone := nullif(trim(coalesce(new.raw_user_meta_data->>'phone','')), '');
  if new.email is null or length(customer_name) not between 1 and 160
    or length(coalesce(customer_phone,'')) > 30
    or (customer_phone is not null and customer_phone !~ '^\+?[0-9 ()-]{7,30}$') then
    raise exception 'Invalid customer profile' using errcode='23514';
  end if;
  -- Explicit columns prevent editable metadata from setting roles/blocking fields.
  -- Existing membership triggers serialize provisioning and forbid dual membership.
  insert into public.users(id,name,email,phone)
    values(new.id,customer_name,new.email,customer_phone);
  return new;
end;
$$;
revoke all on function private.provision_customer_signup() from public, anon, authenticated;
create trigger provision_customer_signup after insert on auth.users
  for each row execute function private.provision_customer_signup();

commit;
