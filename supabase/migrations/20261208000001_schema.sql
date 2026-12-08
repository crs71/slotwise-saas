-- Slotwise — schema, row level security and booking functions.
-- Concept project by Cristian Costea — not a real business.
--
-- Rules the database enforces on its own (not only the UI):
--   * every table has row level security; owners see only their own business;
--   * two bookings of one business can never overlap (exclusion constraint);
--   * customers without an account book only through book_slot(), which checks
--     the service, the opening hours, the time and the Free plan limit;
--   * the plan columns (plan, Stripe ids, demo flag) cannot be changed by owners.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  role       text not null default 'owner' check (role in ('owner', 'admin')),
  created_at timestamptz not null default now()
);

-- Every new auth user gets a profile (role owner).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Used by policies; security definer so it can read profiles without recursion.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

-- -------------------------------------------------------------- businesses
create table public.businesses (
  id                     uuid primary key default gen_random_uuid(),
  owner_id               uuid not null unique references auth.users (id) on delete cascade,
  name                   text not null check (char_length(name) between 2 and 80),
  slug                   text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  timezone               text not null default 'Europe/Bucharest',
  plan                   text not null default 'free' check (plan in ('free', 'pro')),
  stripe_customer_id     text unique,
  stripe_subscription_id text unique,
  is_demo                boolean not null default false,
  created_at             timestamptz not null default now()
);

-- Weekly opening hours: one interval per weekday (ISO: 1 = Monday … 7 = Sunday).
create table public.working_hours (
  business_id uuid not null references public.businesses (id) on delete cascade,
  weekday     smallint not null check (weekday between 1 and 7),
  opens_at    time not null,
  closes_at   time not null,
  primary key (business_id, weekday),
  check (closes_at > opens_at)
);

create table public.services (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  name         text not null check (char_length(name) between 2 and 80),
  duration_min integer not null check (duration_min between 5 and 480),
  price_cents  integer not null check (price_cents >= 0),
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);
create index services_business_idx on public.services (business_id);

create table public.bookings (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references public.businesses (id) on delete cascade,
  service_id     uuid not null references public.services (id) on delete restrict,
  customer_name  text not null check (char_length(customer_name) between 2 and 80),
  customer_email text not null check (customer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(customer_email) <= 254),
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  status         text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at     timestamptz not null default now(),
  check (ends_at > starts_at),
  -- The core rule: no two live bookings of one business share a minute.
  constraint bookings_no_overlap exclude using gist (
    business_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status <> 'cancelled')
);
create index bookings_business_start_idx on public.bookings (business_id, starts_at);
create index bookings_service_idx on public.bookings (service_id);

-- ------------------------------------------------------- row level security
alter table public.profiles      enable row level security;
alter table public.businesses    enable row level security;
alter table public.working_hours enable row level security;
alter table public.services      enable row level security;
alter table public.bookings      enable row level security;

-- profiles: you read your own; admins read all. No one edits roles from the app.
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));

-- businesses: owners manage their own row; admins read all.
create policy "businesses: read own or admin" on public.businesses
  for select to authenticated using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "businesses: create own" on public.businesses
  for insert to authenticated with check (owner_id = (select auth.uid()) and plan = 'free' and not is_demo
    and stripe_customer_id is null and stripe_subscription_id is null);
create policy "businesses: update own" on public.businesses
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Owners may change only these columns; plan and Stripe ids change only on the server.
revoke update on public.businesses from anon, authenticated;
grant update (name, slug, timezone) on public.businesses to authenticated;
revoke insert on public.businesses from anon, authenticated;
grant insert (owner_id, name, slug, timezone) on public.businesses to authenticated;

-- Child tables: allowed when the parent business belongs to you.
create function public.owns_business(b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.businesses where id = b and owner_id = (select auth.uid()));
$$;

create policy "working_hours: owner all" on public.working_hours
  for all to authenticated using ((select public.owns_business(business_id))) with check ((select public.owns_business(business_id)));

create policy "services: owner all" on public.services
  for all to authenticated using ((select public.owns_business(business_id))) with check ((select public.owns_business(business_id)));

-- Owners read and update (confirm / cancel) bookings; customers create them only via book_slot().
create policy "bookings: owner read" on public.bookings
  for select to authenticated using ((select public.owns_business(business_id)));
create policy "bookings: owner update" on public.bookings
  for update to authenticated using ((select public.owns_business(business_id))) with check ((select public.owns_business(business_id)));
revoke update on public.bookings from anon, authenticated;
grant update (status) on public.bookings to authenticated;

-- ---------------------------------------------------------- public reading
-- What the public page /b/<slug> may see: name, hours, active services. Nothing else.
create function public.public_business(p_slug text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'name', b.name, 'slug', b.slug, 'timezone', b.timezone, 'is_demo', b.is_demo,
    'hours', coalesce((select jsonb_agg(jsonb_build_object('weekday', h.weekday, 'opens_at', h.opens_at, 'closes_at', h.closes_at) order by h.weekday)
                       from public.working_hours h where h.business_id = b.id), '[]'::jsonb),
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'duration_min', s.duration_min, 'price_cents', s.price_cents) order by s.price_cents)
                          from public.services s where s.business_id = b.id and s.active), '[]'::jsonb)
  )
  from public.businesses b where b.slug = lower(p_slug);
$$;

-- Free start times for one service on one local day, every 15 minutes.
create function public.available_slots(p_slug text, p_service uuid, p_day date)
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

-- The only way to create a booking. Errors carry a short code the app translates.
create function public.book_slot(p_slug text, p_service uuid, p_start timestamptz, p_name text, p_email text)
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

-- Functions are private by default; open only what each role needs.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.public_business(text) to anon, authenticated;
grant execute on function public.available_slots(text, uuid, date) to anon, authenticated;
grant execute on function public.book_slot(text, uuid, timestamptz, text, text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_business(uuid) to authenticated;
