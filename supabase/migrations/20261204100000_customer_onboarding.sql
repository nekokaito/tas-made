begin;

create table public.customer_onboarding (
  customer_id uuid primary key references public.users(id) on delete cascade,
  status text not null check (status in ('dismissed', 'completed'))
);

alter table public.customer_onboarding enable row level security;
revoke all on public.customer_onboarding from anon, authenticated;
grant select, insert on public.customer_onboarding to authenticated;
grant update (status) on public.customer_onboarding to authenticated;

create policy customer_own_onboarding on public.customer_onboarding
  for all to authenticated
  using (customer_id = (select auth.uid()) and (select private.is_customer()))
  with check (customer_id = (select auth.uid()) and (select private.is_customer()));

-- A dismissal from an older tab must not overwrite a completed guide.
create function public.customer_save_onboarding(p_status text) returns text
language sql security invoker set search_path = '' as $$
  insert into public.customer_onboarding as onboarding (customer_id, status)
  values ((select auth.uid()), p_status)
  on conflict (customer_id) do update
    set status = case when onboarding.status = 'completed' then 'completed' else excluded.status end
  returning status;
$$;

revoke all on function public.customer_save_onboarding(text) from public, anon;
grant execute on function public.customer_save_onboarding(text) to authenticated;

commit;
