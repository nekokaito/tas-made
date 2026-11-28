begin;

-- Enforce new limits on inserts/updates without truncating existing products.
-- NOT VALID preserves older rows; shorten them before validating constraints.
alter table public.products
  add constraint products_name_length
    check (char_length(name) <= 28) not valid,
  add constraint products_description_length
    check (char_length(description) <= 124) not valid;

commit;
