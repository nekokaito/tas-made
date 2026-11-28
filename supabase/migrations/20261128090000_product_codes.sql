begin;

create sequence private.product_code_seq as bigint start with 1 no cycle;
revoke all on sequence private.product_code_seq from public, anon, authenticated;

create function private.next_product_code() returns text
language sql volatile set search_path = '' as $$
  select 'TAS-PR' || lpad(value::text, greatest(3, length(value::text)), '0')
  from (select nextval('private.product_code_seq'::regclass) as value) generated;
$$;
revoke all on function private.next_product_code() from public, anon, authenticated;

-- A volatile default assigns a distinct code to each existing row as well.
-- UUID primary keys and all foreign keys stay unchanged.
alter table public.products
  add column product_code text not null default private.next_product_code(),
  add constraint products_product_code_unique unique (product_code),
  add constraint products_product_code_format check (product_code ~ '^TAS-PR[0-9]{3,}$');

create function private.preserve_product_code() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.product_code is distinct from old.product_code then
    raise exception 'Product codes cannot be changed' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.preserve_product_code() from public, anon, authenticated;
create trigger preserve_product_code before update on public.products
  for each row execute function private.preserve_product_code();

commit;
