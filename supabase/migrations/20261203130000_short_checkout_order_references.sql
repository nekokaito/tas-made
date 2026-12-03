begin;

create sequence private.checkout_order_reference_seq as bigint start with 1 no cycle;
revoke all on sequence private.checkout_order_reference_seq from public, anon, authenticated;

-- Leave existing references intact and start after any previously assigned short references.
select setval(
  'private.checkout_order_reference_seq'::regclass,
  coalesce(max(substring(order_number from '^TAS-ORD([0-9]{1,18})$')::bigint), 0) + 1,
  false
)
from public.orders;

create function private.assign_checkout_order_reference() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ordinal text := nextval('private.checkout_order_reference_seq'::regclass)::text;
begin
  new.order_number := 'TAS-ORD' || lpad(ordinal, greatest(3, length(ordinal)), '0');
  return new;
end;
$$;
revoke all on function private.assign_checkout_order_reference() from public, anon, authenticated;

create trigger assign_checkout_order_reference before insert on public.orders
  for each row when (new.checkout_payment_method_id is not null)
  execute function private.assign_checkout_order_reference();

commit;
