-- Create a profile for every new Supabase Auth user.
-- New accounts are NOT granted owner privileges automatically.
-- Promote the intended owner explicitly in Supabase SQL Editor after confirming the account.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, display_name, is_owner)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, 'owner'), '@', 1)
    ),
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Existing account bootstrap (run separately after checking the exact email):
-- insert into public.user_profiles (id, display_name, is_owner)
-- select id, coalesce(raw_user_meta_data->>'full_name', split_part(email, '@', 1)), true
-- from auth.users
-- where lower(email) = lower('YOUR_SUPABASE_LOGIN_EMAIL')
-- on conflict (id) do update set is_owner = true;
