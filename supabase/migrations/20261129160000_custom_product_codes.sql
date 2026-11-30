begin;

create sequence private.custom_product_code_seq as bigint start with 1 no cycle;
revoke all on sequence private.custom_product_code_seq from public, anon, authenticated;

create function private.next_custom_product_code() returns text
language sql volatile set search_path = '' as $$
  select 'TAS-CS' || lpad(value::text, greatest(3, length(value::text)), '0')
  from (select nextval('private.custom_product_code_seq'::regclass) as value) generated;
$$;
revoke all on function private.next_custom_product_code() from public, anon, authenticated;

-- Assign codes to existing requests while preserving UUIDs and references.
alter table public.custom_orders
  add column product_code text not null default private.next_custom_product_code(),
  add constraint custom_orders_product_code_unique unique (product_code),
  add constraint custom_orders_product_code_format check (product_code ~ '^TAS-CS[0-9]{3,}$');

create trigger preserve_custom_product_code before update on public.custom_orders
  for each row execute function private.preserve_product_code();

commit;
