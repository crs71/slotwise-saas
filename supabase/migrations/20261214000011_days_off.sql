-- Days off: the owner marks holidays or closures (one day or a range, in the
-- shop's own calendar). No slots are offered on those days, book_slot refuses
-- them, and the public page shows them as closed.

create table public.days_off (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  starts_on   date not null,
  ends_on     date not null,
  note        text check (note is null or char_length(note) <= 80),
  created_at  timestamptz not null default now(),
  check (ends_on >= starts_on),
  check (ends_on - starts_on <= 366)
);
create index days_off_business_idx on public.days_off (business_id, ends_on);

alter table public.days_off enable row level security;
create policy "days_off: owner all" on public.days_off
  for all to authenticated
  using ((select private.owns_business(business_id)))
  with check ((select private.owns_business(business_id)));
-- (grants restated at the end, after Supabase's default grants are revoked)

create or replace function public.available_slots(p_slug text, p_service uuid, p_day date)
returns setof timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  b public.businesses;
  s public.services;
  h public.working_hours;
begin
  select * into b from public.businesses where slug = lower(p_slug);
  if not found then return; end if;
  select * into s from public.services where id = p_service and business_id = b.id and active;
  if not found then return; end if;
  select * into h from public.working_hours where business_id = b.id and weekday = extract(isodow from p_day);
  if not found then return; end if;
  if exists (select 1 from public.days_off o where o.business_id = b.id and p_day between o.starts_on and o.ends_on) then return; end if;

  return query
    select t
    from generate_series(
           (p_day + h.opens_at) at time zone b.timezone,
           (p_day + h.closes_at) at time zone b.timezone - make_interval(mins => s.duration_min),
           interval '15 minutes') as t
    where t > now() + interval '30 minutes'
      and not exists (
        select 1 from public.bookings k
        where k.business_id = b.id and k.status <> 'cancelled'
          and tstzrange(k.starts_at, k.ends_at, '[)') && tstzrange(t, t + make_interval(mins => s.duration_min), '[)'));
end $$;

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

create or replace function public.public_business(p_slug text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'name', b.name, 'slug', b.slug, 'timezone', b.timezone, 'is_demo', b.is_demo,
    'hours', coalesce((select jsonb_agg(jsonb_build_object('weekday', h.weekday, 'opens_at', h.opens_at, 'closes_at', h.closes_at) order by h.weekday)
                       from public.working_hours h where h.business_id = b.id), '[]'::jsonb),
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'duration_min', s.duration_min, 'price_cents', s.price_cents) order by s.price_cents)
                          from public.services s where s.business_id = b.id and s.active), '[]'::jsonb),
    -- only the dates, never the owner's note
    'days_off', coalesce((select jsonb_agg(jsonb_build_object('from', o.starts_on, 'to', o.ends_on) order by o.starts_on)
                          from public.days_off o where o.business_id = b.id and o.ends_on >= (now() at time zone b.timezone)::date), '[]'::jsonb)
  )
  from public.businesses b where b.slug = lower(p_slug);
$$;

revoke all on public.days_off from anon;
revoke all on public.days_off from authenticated;
-- (grants restated at the end, after Supabase's default grants are revoked)
grant select, insert, delete on public.days_off to authenticated;
