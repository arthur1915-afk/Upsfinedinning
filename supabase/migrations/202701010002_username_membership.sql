-- Username-based loyalty registration and automatic member profile creation.
alter table public.loyalty_accounts
  add column if not exists username text;
create unique index if not exists loyalty_accounts_username_uidx
  on public.loyalty_accounts(lower(username)) where username is not null;

create or replace function public.create_loyalty_account_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
  v_name text;
  v_contact_email text;
  v_member_number text;
begin
  v_username := lower(coalesce(new.raw_user_meta_data->>'username',''));
  v_name := coalesce(nullif(new.raw_user_meta_data->>'full_name',''), v_username, 'UP''s Member');
  v_contact_email := nullif(new.raw_user_meta_data->>'contact_email','');
  if v_username = '' then
    raise exception 'A username is required to create a loyalty account';
  end if;
  v_member_number := 'UPS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));

  insert into public.loyalty_accounts
    (user_id, username, customer_name, customer_email, member_number)
  values
    (new.id, v_username, v_name, v_contact_email, v_member_number)
  on conflict (user_id) where user_id is not null do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_loyalty on auth.users;
create trigger on_auth_user_created_loyalty
  after insert on auth.users
  for each row execute procedure public.create_loyalty_account_for_new_user();
