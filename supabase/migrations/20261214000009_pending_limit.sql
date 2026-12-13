-- Anti-spam: one email address may hold at most 3 unconfirmed future bookings
-- at a shop. Without this, anyone could fill a shop's calendar (and its Free
-- plan quota) with fake requests. Confirmed bookings do not count.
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
  select * into h from public.working_hours where business_id = b.id and weekday = extract(isodow from local_start);
  if not found or local_start::time < h.opens_at
     or (local_start + make_interval(mins => s.duration_min))::time > h.closes_at
     or (local_start + make_interval(mins => s.duration_min))::date <> local_start::date then
    raise exception 'outside_hours' using errcode = 'P0001';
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

-- create or replace keeps the existing grants; restated here for clarity.
revoke execute on function public.book_slot(text, uuid, timestamptz, text, text) from public;
grant execute on function public.book_slot(text, uuid, timestamptz, text, text) to anon, authenticated;
