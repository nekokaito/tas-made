begin;

-- Only inspect submitted fields. A status update can still process an older record.
create function private.check_submission_text() returns trigger
language plpgsql set search_path = '' as $$
declare
  field text;
  value text;
  normalized text;
  words text[];
  word text;
  previous text;
  repeats integer;
  payload jsonb := to_jsonb(new);
begin
  foreach field in array tg_argv loop
    if tg_op = 'UPDATE' and payload -> field is not distinct from to_jsonb(old) -> field then
      continue;
    end if;
    for value in select jsonb_array_elements_text(
      case when jsonb_typeof(payload -> field) = 'array' then payload -> field
           else jsonb_build_array(payload -> field) end
    ) loop
      if value is null or value = '' then continue; end if;
      normalized := lower(translate(normalize(value, NFKC), U&'\200B\200C\200D\FEFF', ''));
      if normalized ~ '([^[:space:]0-9])\1{5,}|([^[:space:]0-9]{2,4})\2{3,}' then
        raise exception 'Remove repeated text in %.', field using errcode = '23514';
      end if;
      words := regexp_split_to_array(normalized, '[^[:alnum:]ঀ-৿]+');
      previous := null;
      repeats := 0;
      foreach word in array words loop
        if word = '' then continue; end if;
        if word = any(array['fuck','fucking','motherfucker','shit','bullshit','bitch','asshole',
            'cunt','madarchod','bokachoda','balchoda','মাদারচোদ','বোকাচোদা']) then
          raise exception 'Please reword the inappropriate language in %.', field using errcode = '23514';
        end if;
        repeats := case when word = previous then repeats + 1 else 1 end;
        if repeats >= 4 or word ~ '^([0-9])\1{5,}$|^(qwerty|asdfgh|zxcvbn|qwertyuiop|asdfghjkl|zxcvbnm|asdf|jkl)+$' then
          raise exception 'Remove keyboard spam in %.', field using errcode = '23514';
        end if;
        previous := word;
      end loop;
    end loop;
  end loop;
  return new;
end;
$$;

create trigger check_submission_text before insert or update of customer_name, delivery_address on private.checkout_drafts
for each row execute function private.check_submission_text('customer_name','delivery_address');
create trigger check_submission_text before insert or update of message on public.customer_complaints
for each row execute function private.check_submission_text('message');
create trigger check_submission_text before insert or update of title, description, admin_note on public.custom_orders
for each row execute function private.check_submission_text('title','description','admin_note');
create trigger check_submission_text before insert or update of name, slug on public.categories
for each row execute function private.check_submission_text('name','slug');
create trigger check_submission_text before insert or update of name, description, tags on public.products
for each row execute function private.check_submission_text('name','description','tags');
create trigger check_submission_text before insert or update of status_reason on public.orders
for each row execute function private.check_submission_text('status_reason');
create trigger check_submission_text before insert or update of rejection_reason on public.payments
for each row execute function private.check_submission_text('rejection_reason');
create trigger check_submission_text before insert or update of block_reason on public.users
for each row execute function private.check_submission_text('block_reason');
create trigger check_submission_text before insert or update of account_name on public.payment_methods
for each row execute function private.check_submission_text('account_name');
create trigger check_submission_text before insert or update of name on public.admins
for each row execute function private.check_submission_text('name');

commit;
