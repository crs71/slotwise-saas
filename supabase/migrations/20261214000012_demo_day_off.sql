-- The demo shop gets one upcoming day off, so the feature is visible.

create or replace function public.seed_demo_business(p_owner uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  biz uuid;
  svc uuid[];
  d date;
  i int := 0;
  past_in_month int := 0;
  next_in_month int := 0;
  start_local timestamp;
  now_local timestamp := now() at time zone 'Europe/Bucharest';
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

  for d in select generate_series(current_date - 56, current_date + 10, interval '1 day')::date loop
    continue when extract(isodow from d) = 7;
    for pick in 0..1 loop
      i := i + 1;
      start_local := d + case when extract(isodow from d) = 6
                              then make_time(10 + pick * 2, (i % 2) * 30, 0)
                              else make_time(9 + (i * 3) % 6 + pick * 2, (i % 2) * 30, 0) end;
      continue when start_local between now_local - interval '1 hour' and now_local + interval '1 hour';
      if date_trunc('month', start_local) = date_trunc('month', now_local) then
        if start_local < now_local then
          continue when past_in_month >= 6 or start_local < now_local - interval '4 days';
          past_in_month := past_in_month + 1;
        else
          continue when next_in_month >= 6;
          next_in_month := next_in_month + 1;
        end if;
      end if;
      insert into public.bookings (business_id, service_id, customer_name, customer_email, starts_at, ends_at, status)
      select biz, s.id, names[1 + i % array_length(names, 1)],
             lower(replace(names[1 + i % array_length(names, 1)], ' ', '.')) || '@example.com',
             start_local at time zone tz,
             (start_local + make_interval(mins => s.duration_min)) at time zone tz,
             case when start_local < now_local then (case when i % 9 = 0 then 'cancelled' else 'confirmed' end)
                  when i % 3 = 0 then 'pending' else 'confirmed' end
      from public.services s where s.id = svc[1 + (i * 7) % 5]
      on conflict do nothing;
    end loop;
  end loop;
  -- One upcoming day off (after the seeded bookings, inside the 14 days the
  -- booking page shows), so visitors see a closed day and the Days off card.
  d := current_date + 12;
  if extract(isodow from d) = 7 then d := d + 1; end if;
  insert into public.days_off (business_id, starts_on, ends_on, note) values (biz, d, d, 'Team training');
  return biz;
end $$;
