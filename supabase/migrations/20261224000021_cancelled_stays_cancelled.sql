-- NOT APPLIED YET: written on 24 December 2026, never run against a database.
-- Review it, then run it in the SQL editor or with `supabase db push`.
--
-- A cancelled booking cannot be brought back by a direct update. The app
-- already refuses it, but an owner may update bookings.status over the API, and
-- reviving old bookings would go around the Free plan limit, which only
-- book_slot() and owner_add_booking() check.
--
-- reschedule_customer_booking() does set a booking to cancelled and back, inside
-- one transaction. It is security definer, so there current_user is the owner of
-- the function, not "authenticated". This trigger function must therefore stay
-- security invoker (the default).

create function private.keep_cancelled()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    raise exception 'booking_cancelled' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function private.keep_cancelled() from public;

create trigger keep_cancelled
  before update of status on public.bookings
  for each row
  when (old.status = 'cancelled' and new.status <> 'cancelled')
  execute function private.keep_cancelled();
