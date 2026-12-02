insert into public.notifications (user_id, custom_order_id, title, message, created_at)
select request.user_id, request.id, 'Custom request pending',
  request.title || ' is awaiting review.', request.created_at
from public.custom_orders as request
where request.status = 'pending'
  and not exists (
    select 1 from public.notifications as notice
    where notice.custom_order_id = request.id
      and notice.user_id = request.user_id
      and notice.title = 'Custom request pending'
  );
