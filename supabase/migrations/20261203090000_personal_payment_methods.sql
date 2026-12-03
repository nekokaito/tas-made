alter table public.payment_methods
  drop constraint payment_methods_account_type_check,
  add constraint payment_methods_account_type_check
    check (account_type in ('merchant', 'business', 'personal'));
