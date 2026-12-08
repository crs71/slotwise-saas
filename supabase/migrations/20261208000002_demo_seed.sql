-- Slotwise — demo account and demo data.
-- The demo login is public on purpose (it is shown on the sign-in page):
--   demo@slotwise.test / slotwise-demo
-- "Demo Barber Studio" is a made-up business.

-- Fills (or refills) the demo business of one owner. Not callable from the app directly.
create function public.seed_demo_business(p_owner uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  biz uuid;
  svc uuid[];
  d date;
  i int := 0;
  in_month int := 0;
  start_local timestamp;
  pick int;
  names text[] := array['Andrei Pop','Maria Ionescu','Radu Stan','Elena Dumitru','Mihai Georgescu','Ioana Marin',
                        'Vlad Constantin','Ana Stoica','Tudor Munteanu','Irina Matei','Paul Dobre','Sofia Lungu'];
  tz constant text := 'Europe/Bucharest';
begin
  delete from public.businesses where owner_id = p_owner;

  insert into public.businesses (owner_id, name, slug, timezone, plan, is_demo)
  values (p_owner, 'Demo Barber Studio', 'demo-barber', tz, 'free', true)
  returning id into biz;

  insert into public.working_hours (business_id, weekday, opens_at, closes_at)
  select biz, w, time '09:00', time '18:00' from generate_series(1, 5) w
  union all select biz, 6, time '10:00', time '15:00';

  with s as (
    insert into public.services (business_id, name, duration_min, price_cents) values
      (biz, 'Haircut', 30, 2500),
      (biz, 'Beard trim', 20, 1500),
      (biz, 'Haircut + beard', 45, 3500),
      (biz, 'Kids cut', 30, 1800),
      (biz, 'Hot towel shave', 45, 3000)
    returning id, price_cents)
  select array_agg(id order by price_cents) into svc from s;

  -- About five weeks of history and one week ahead, two bookings per open day.
  -- The current month keeps at most 12, so visitors can still book on the Free plan (limit 20).
  for d in select generate_series(current_date - 28, current_date + 7, interval '1 day')::date loop
    continue when extract(isodow from d) = 7;
    for pick in 0..1 loop
      i := i + 1;
      -- Weekdays 9:00–16:30, Saturdays 10:00–14:30, so every booking ends before closing.
      start_local := d + case when extract(isodow from d) = 6
                              then make_time(10 + (i * 3) % 3 + pick * 2, (i % 2) * 30, 0)
                              else make_time(9 + (i * 3) % 6 + pick * 2, (i % 2) * 30, 0) end;
      -- ON CONFLICT DO NOTHING also skips a booking that would overlap another one.
      continue when (start_local at time zone tz) between now() - interval '1 hour' and now() + interval '1 hour';
      if date_trunc('month', start_local) = date_trunc('month', (now() at time zone tz)) then
        continue when in_month >= 12;
        in_month := in_month + 1;
      end if;
      insert into public.bookings (business_id, service_id, customer_name, customer_email, starts_at, ends_at, status)
      select biz, s.id, names[1 + i % array_length(names, 1)],
             lower(replace(names[1 + i % array_length(names, 1)], ' ', '.')) || '@example.com',
             start_local at time zone tz,
             (start_local + make_interval(mins => s.duration_min)) at time zone tz,
             case when start_local < (now() at time zone tz) then (case when i % 9 = 0 then 'cancelled' else 'confirmed' end)
                  when i % 3 = 0 then 'pending' else 'confirmed' end
      from public.services s where s.id = svc[1 + (i * 7) % 5]
      on conflict do nothing;
    end loop;
  end loop;
  return biz;
end $$;

-- The "Reset demo data" button: works only for the owner of a demo business.
create function public.reset_demo_data()
returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.businesses where owner_id = (select auth.uid()) and is_demo) then
    raise exception 'not_demo' using errcode = '42501';
  end if;
  return public.seed_demo_business((select auth.uid()));
end $$;

revoke execute on function public.seed_demo_business(uuid) from public, anon, authenticated;
revoke execute on function public.reset_demo_data() from public, anon;
grant execute on function public.reset_demo_data() to authenticated;

-- The demo user (email confirmed, password sign-in) and its business.
do $$
declare
  uid uuid := '5107e15e-0000-4000-8000-000000000001';
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'demo@slotwise.test',
          extensions.crypt('slotwise-demo', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', '{"demo":true}', now(), now(), '', '', '', '')
  on conflict (id) do nothing;

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', 'demo@slotwise.test', 'email_verified', true),
          'email', now(), now(), now())
  on conflict do nothing;

  perform public.seed_demo_business(uid);
end $$;
