begin;

create function private.order_has_verified_payment(p_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.payments p where p.order_id = p_id and p.status = 'verified'
  );
$$;
revoke all on function private.order_has_verified_payment(uuid) from public, anon, authenticated;

create function public.customer_receiptable_orders(p_ids uuid[])
returns table (order_id uuid) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_customer() then
    raise exception 'Customer access required.' using errcode = '42501';
  end if;

  return query
    select o.id from public.orders o
    where o.id = any(p_ids) and o.user_id = auth.uid()
      and private.order_has_verified_payment(o.id);
end;
$$;
revoke all on function public.customer_receiptable_orders(uuid[]) from public, anon, authenticated;
grant execute on function public.customer_receiptable_orders(uuid[]) to authenticated;

create or replace function public.customer_order_receipt(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare receipt jsonb; receipt_available boolean;
begin
  if not private.is_customer() then
    raise exception 'Customer access required.' using errcode = '42501';
  end if;

  select private.order_has_verified_payment(o.id) into receipt_available
  from public.orders o where o.id = p_id and o.user_id = auth.uid();
  if not found then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;
  if not receipt_available then
    raise exception 'The receipt is available after payment verification.' using errcode = 'PT409';
  end if;

  select jsonb_build_object(
    'record', jsonb_build_object(
      'order_number', o.order_number, 'status', o.status, 'status_reason', o.status_reason,
      'created_at', o.created_at, 'customer_name', o.customer_name, 'customer_phone', o.customer_phone,
      'customer_email', o.customer_email, 'delivery_address', o.delivery_address,
      'payment_method', (select jsonb_build_object('provider', m.provider) from public.payment_methods m where m.id = o.checkout_payment_method_id),
      'subtotal', o.subtotal, 'delivery_charge', o.delivery_charge, 'total_amount', o.total_amount
    ),
    'related', jsonb_build_object(
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'item_name', i.item_name, 'quantity', i.quantity, 'unit_price', i.unit_price,
          'custom_order_id', i.custom_order_id, 'product', (select jsonb_build_object('image_url', p.image_url) from public.products p where p.id = i.product_id)
        ) order by i.id)
        from public.order_items i where i.order_id = o.id
      ), '[]'::jsonb),
      'payments', coalesce((
        select jsonb_agg(jsonb_build_object(
          'provider', p.provider, 'receiver_number', p.receiver_number, 'sender_number', p.sender_number,
          'transaction_id', p.transaction_id, 'amount', p.amount, 'status', p.status,
          'created_at', p.created_at, 'verified_at', p.verified_at, 'rejection_reason', p.rejection_reason
        ) order by p.created_at desc, p.id desc)
        from public.payments p where p.order_id = o.id
      ), '[]'::jsonb)
    )
  ) into receipt
  from public.orders o where o.id = p_id and o.user_id = auth.uid();

  return receipt;
end;
$$;

commit;
