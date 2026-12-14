-- The owner can add a booking themselves: a customer who phoned or walked in.
-- It is confirmed at once and marked as added by the owner. The email is
-- optional (phone customers may not give one). The owner may book outside
-- the published hours or on a day off (their decision), but two bookings can
-- still never overlap (the exclusion constraint) and the Free plan limit applies.

alter table public.bookings alter column customer_email drop not null;
alter table public.bookings add column added_by_owner boolean not null default false;

create function public.owner_add_booking(p_service uuid, p_start timestamptz, p_name text, p_email text default null)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  b public.businesses;
  s public.services;
  email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  new_id uuid;
begin
  select * into b from public.businesses where owner_id = auth.uid();
  if not found then raise exception 'business_not_found' using errcode = 'P0002'; end if;
  select * into s from public.services where id = p_service and business_id = b.id;
  if not found then raise exception 'service_not_found' using errcode = 'P0002'; end if;
  -- A walk-in can be noted up to an hour after it started, not later.
  if p_start < now() - interval '1 hour' then raise exception 'slot_in_past' using errcode = 'P0001'; end if;

  if b.plan = 'free' and (
       select count(*) from public.bookings k
       where k.business_id = b.id and k.status <> 'cancelled'
         and date_trunc('month', k.starts_at at time zone b.timezone)
             = date_trunc('month', p_start at time zone b.timezone)) >= 20 then
    raise exception 'plan_limit' using errcode = 'P0001';
  end if;

  begin
    insert into public.bookings (business_id, service_id, customer_name, customer_email, starts_at, ends_at, status, added_by_owner)
    values (b.id, s.id, trim(p_name), email, p_start, p_start + make_interval(mins => s.duration_min), 'confirmed', true)
    returning id into new_id;
  exception when exclusion_violation then
    raise exception 'slot_taken' using errcode = 'P0001';
  end;
  return new_id;
end $$;

revoke execute on function public.owner_add_booking(uuid, timestamptz, text, text) from public, anon;
grant execute on function public.owner_add_booking(uuid, timestamptz, text, text) to authenticated;
