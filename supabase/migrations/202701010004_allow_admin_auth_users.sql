-- Allow Supabase Auth users created by the trusted admin workflow to exist
-- without automatically creating a loyalty account. Public member signups still
-- provide username metadata and receive a loyalty account as before.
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
  if v_username = '' then
    return new;
  end if;

  v_name := coalesce(nullif(new.raw_user_meta_data->>'full_name',''), v_username, 'UP''s Member');
  v_contact_email := nullif(new.raw_user_meta_data->>'contact_email','');
  v_member_number := 'UPS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));

  insert into public.loyalty_accounts
    (user_id, username, customer_name, customer_email, member_number)
  values
    (new.id, v_username, v_name, v_contact_email, v_member_number)
  on conflict (user_id) where user_id is not null do nothing;

  return new;
end;
$$;
