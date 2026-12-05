-- The existing complaint read policy limits this relationship to authorized admins.
grant select (user_id) on public.customer_complaints to authenticated;

create or replace function private.notify_cms_complaint() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  submitter_name text;
begin
  select u.name into submitter_name from public.users u where u.id = new.user_id;

  insert into public.cms_notifications(admin_id, kind, record_id, title, message)
    select id, 'complaint', new.id,
      format('Complaint from %s', coalesce(submitter_name, 'Anonymous')), new.message
    from public.admins;
  return new;
end;
$$;

update public.cms_notifications n
set title = format('Complaint from %s', u.name)
from public.customer_complaints c
join public.users u on u.id = c.user_id
where n.kind = 'complaint' and n.record_id = c.id
  and n.title is distinct from format('Complaint from %s', u.name);
