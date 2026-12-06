begin;

create function public.cms_claim_gmail_notification_email() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  job jsonb := public.cms_claim_notification_email();
  job_id uuid := (job->>'id')::uuid;
begin
  if job is null then return null; end if;

  -- Gmail cannot deduplicate a retry after a worker lost the provider's
  -- response. Keep the alert visible as failed instead of sending it twice.
  if exists (
    select 1 from private.cms_notification_email_queue
    where notification_id = job_id and uncertain_since is not null
  ) then
    perform public.cms_finish_notification_email(
      job_id, (job->>'leaseId')::uuid, 'failed', 0,
      'Previous email delivery could not be confirmed. Check the sender’s mail history.'
    );
    return null;
  end if;

  return job;
end;
$$;
revoke all on function public.cms_claim_gmail_notification_email() from public, anon, authenticated;
grant execute on function public.cms_claim_gmail_notification_email() to service_role;

commit;
