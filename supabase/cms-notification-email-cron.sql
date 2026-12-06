-- Run after deploying the app and applying the notification email migrations.
-- In Supabase Vault, add cms_notification_email_site_url (the deployed site's
-- HTTPS origin) and cms_notification_email_worker_secret (the same random secret
-- of at least 32 characters configured as CMS_NOTIFICATION_EMAIL_WORKER_SECRET).
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if (select count(*) <> 1 from vault.decrypted_secrets
        where name = 'cms_notification_email_site_url'
          and decrypted_secret ~ '^https://[^/[:space:]]+/?$')
    or (select count(*) <> 1 from vault.decrypted_secrets
        where name = 'cms_notification_email_worker_secret' and length(decrypted_secret) >= 32) then
    raise exception 'Add the CMS notification email site URL and worker secret to Supabase Vault first.';
  end if;
end;
$$;

select cron.schedule('cms-notification-email', '* * * * *', $job$
  select net.http_post(
    url := rtrim(site.decrypted_secret, '/') || '/api/internal/cms-notification-email',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || token.decrypted_secret
    ),
    timeout_milliseconds := 25000
  )
  from vault.decrypted_secrets site
  cross join vault.decrypted_secrets token
  where site.name = 'cms_notification_email_site_url'
    and token.name = 'cms_notification_email_worker_secret'
    and exists (
      select 1 from private.cms_notification_email_queue
      where not failed and next_attempt_at <= now()
    );
$job$);

select private.schedule_customer_notification_email();
