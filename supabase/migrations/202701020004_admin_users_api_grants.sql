-- Ensure Supabase API roles have SQL privileges on admin_users.
-- Row-level security continues to restrict authenticated users to their own row;
-- service_role is used only by the trusted server-side staff API.
grant usage on schema public to authenticated, service_role;
grant select on table public.admin_users to authenticated;
grant select, insert, update, delete on table public.admin_users to service_role;
