create function public.cms_save_admin_photo(
  p_image_url text, p_public_id text, p_expected_public_id text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.require_admin();
  previous_public_id text;
begin
  if p_public_id is null
    or p_public_id !~ ('^tasmade/admins/' || actor::text || '/[a-f0-9-]{36}$')
    or p_image_url is null
    or p_image_url !~ ('^https://res\.cloudinary\.com/[a-zA-Z0-9_-]+/image/upload/(v[0-9]+/)?'
      || p_public_id || '\.(jpe?g|png|webp)$') then
    raise exception 'Invalid admin photo reference' using errcode = '23514';
  end if;

  select image_public_id into previous_public_id
  from public.admins where id = actor for update;
  if not found then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if previous_public_id is distinct from p_expected_public_id then
    raise exception 'Profile photo changed' using errcode = '40001';
  end if;

  update public.admins set image_url = p_image_url, image_public_id = p_public_id
  where id = actor;
  return previous_public_id;
end;
$$;

revoke all on function public.cms_save_admin_photo(text, text, text)
  from public, anon, authenticated;
grant execute on function public.cms_save_admin_photo(text, text, text)
  to authenticated;
