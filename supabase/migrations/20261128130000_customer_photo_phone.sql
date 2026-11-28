begin;

-- Require phone numbers for future signups without modifying older accounts.
create or replace function private.provision_customer_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare customer_name text; customer_phone text;
begin
  if new.raw_user_meta_data->>'customer_signup' is distinct from 'true' then return new; end if;
  customer_name := trim(coalesce(new.raw_user_meta_data->>'name',''));
  customer_phone := trim(coalesce(new.raw_user_meta_data->>'phone',''));
  if new.email is null or length(customer_name) not between 1 and 160
    or customer_phone !~ '^\+?[0-9 ()-]{7,30}$'
    or length(regexp_replace(customer_phone,'[^0-9]','','g')) not between 7 and 15 then
    raise exception 'A valid customer name and phone are required' using errcode='23514';
  end if;
  insert into public.users(id,name,email,phone) values(new.id,customer_name,new.email,customer_phone);
  return new;
end;
$$;

create function public.customer_save_photo(p_image_url text, p_public_id text, p_expected timestamptz)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); current_profile public.users;
begin
  if actor is null then raise exception 'Sign in required' using errcode='28000'; end if;
  select * into current_profile from public.users where id=actor for update;
  if not found or current_profile.is_blocked then raise exception 'Customer access required' using errcode='42501'; end if;
  if p_expected is null or current_profile.updated_at <> p_expected then
    raise exception 'Profile changed' using errcode='40001';
  end if;
  if p_image_url is null or p_image_url !~ '^https://res\.cloudinary\.com/'
    or p_public_id is null or p_public_id !~ ('^tasmade/users/' || actor::text || '/[a-f0-9-]{36}$') then
    raise exception 'Invalid customer photo reference' using errcode='23514';
  end if;
  update public.users set image_url=p_image_url,image_public_id=p_public_id where id=actor;
  return current_profile.image_public_id;
end;
$$;
revoke all on function public.customer_save_photo(text,text,timestamptz) from public, anon;
grant execute on function public.customer_save_photo(text,text,timestamptz) to authenticated;

commit;
