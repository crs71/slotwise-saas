-- The demo login is public on purpose (it is printed on the login page), so
-- nobody may change its password, email or phone: otherwise one visitor could
-- lock everyone else out. A browser can call auth.updateUser() directly with
-- the demo session, so the check lives in the database, not in the app.
create function private.protect_demo_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.id = '5107e15e-0000-4000-8000-000000000001'::uuid
     and (new.encrypted_password is distinct from old.encrypted_password
          or new.email is distinct from old.email
          or new.phone is distinct from old.phone) then
    raise exception 'demo_account_locked' using hint = 'The shared demo account cannot change its credentials.';
  end if;
  return new;
end;
$$;

create trigger protect_demo_user
  before update on auth.users
  for each row execute function private.protect_demo_user();
