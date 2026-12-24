-- NOT APPLIED YET: written on 24 December 2026, never run against a database.
-- Apply it BEFORE deploying the code from the same commit: the app reads
-- bookings.price_cents, which this migration adds.
--
-- 1. A booking keeps the price and the length it was made with. Until now both
--    were read from the service, so changing a price also changed past bookings,
--    the month's expected revenue and what the customer saw on the private link.
--    The length needs no new column: it is ends_at - starts_at.
-- 2. A customer cannot book more than 60 days ahead. The page offers 14 days,
--    but a direct call to book_slot() accepted any date, years away.

alter table public.bookings add column price_cents integer check (price_cents >= 0);
-- Best guess for the bookings made before this migration: today's price.
update public.bookings k set price_cents = s.price_cents
  from public.services s where s.id = k.service_id;

-- A trigger, so every way of adding a booking (book_slot, owner_add_booking,
-- the demo data) keeps the price without repeating it in each function.
create function private.keep_booking_price()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.price_cents is null then
    select s.price_cents into new.price_cents from public.services s where s.id = new.service_id;
  end if;
  return new;
end $$;
revoke execute on function private.keep_booking_price() from public;

create trigger keep_booking_price
  before insert on public.bookings
  for each row execute function private.keep_booking_price();

alter table public.bookings alter column price_cents set not null;

-- Owners may still update only status and note (column privileges), so a kept
-- price cannot be edited over the API.

create or replace function public.customer_booking(p_id uuid)
returns table (business_name text, business_slug text, timezone text, service_name text,
               duration_min int, price_cents int, starts_at timestamptz, status text, service_id uuid)
language sql stable security definer set search_path = '' as $$
  select b.name, b.slug, b.timezone, s.name,
         (extract(epoch from k.ends_at - k.starts_at) / 60)::int, k.price_cents, k.starts_at, k.status, s.id
  from public.bookings k
  join public.businesses b on b.id = k.business_id
  join public.services s on s.id = k.service_id
  where k.id = p_id;
$$;

-- reschedule_customer_booking() needs no change: the row keeps its id and its
-- price, and takes the service's current length, which is the one book_slot()
-- checked against the calendar.

-- The same as in 20261214000015_breaks.sql, plus the 60-day limit.
create or replace function public.book_slot(p_slug text, p_service uuid, p_start timestamptz, p_name text, p_email text)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  b public.businesses;
  s public.services;
  h public.working_hours;
  local_start timestamp;
  new_id uuid;
begin
  select * into b from public.businesses where slug = lower(p_slug);
  if not found then raise exception 'business_not_found' using errcode = 'P0002'; end if;
  select * into s from public.services where id = p_service and business_id = b.id and active;
  if not found then raise exception 'service_not_found' using errcode = 'P0002'; end if;

  if p_start <= now() + interval '30 minutes' then raise exception 'slot_in_past' using errcode = 'P0001'; end if;
  if extract(minute from p_start)::int % 15 <> 0 or extract(second from p_start) <> 0 then
    raise exception 'slot_not_aligned' using errcode = 'P0001';
  end if;

  local_start := p_start at time zone b.timezone;
  if local_start::date > (now() at time zone b.timezone)::date + 60 then
    raise exception 'too_far_ahead' using errcode = 'P0001';
  end if;
  select * into h from public.working_hours where business_id = b.id and weekday = extract(isodow from local_start);
  if not found or local_start::time < h.opens_at
     or (local_start + make_interval(mins => s.duration_min))::time > h.closes_at
     or (local_start + make_interval(mins => s.duration_min))::date <> local_start::date then
    raise exception 'outside_hours' using errcode = 'P0001';
  end if;
  if h.break_start is not null
     and local_start::time < h.break_end
     and (local_start + make_interval(mins => s.duration_min))::time > h.break_start then
    raise exception 'outside_hours' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.days_off o where o.business_id = b.id and local_start::date between o.starts_on and o.ends_on) then
    raise exception 'day_off' using errcode = 'P0001';
  end if;

  if (select count(*) from public.bookings k
      where k.business_id = b.id and k.customer_email = lower(trim(p_email))
        and k.status = 'pending' and k.starts_at > now()) >= 3 then
    raise exception 'too_many_pending' using errcode = 'P0001';
  end if;

  -- Free plan: 20 bookings per calendar month (in the business time zone).
  if b.plan = 'free' and (
       select count(*) from public.bookings k
       where k.business_id = b.id and k.status <> 'cancelled'
         and date_trunc('month', k.starts_at at time zone b.timezone) = date_trunc('month', local_start)) >= 20 then
    raise exception 'plan_limit' using errcode = 'P0001';
  end if;

  begin
    insert into public.bookings (business_id, service_id, customer_name, customer_email, starts_at, ends_at)
    values (b.id, s.id, trim(p_name), lower(trim(p_email)), p_start, p_start + make_interval(mins => s.duration_min))
    returning id into new_id;
  exception when exclusion_violation then
    raise exception 'slot_taken' using errcode = 'P0001';
  end;
  return new_id;
end $$;
