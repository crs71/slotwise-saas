-- The booking id is the key of the customer's private cancel link (/booking/<id>).
-- The calendar feed may be shared with staff, so it returns a stable hash as the
-- event id instead of the booking id.

create or replace function public.calendar_feed(p_token uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', b.name,
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object(
               'uid', left(encode(sha256(convert_to('slotwise-feed:' || k.id::text, 'UTF8')), 'hex'), 32),
               'starts_at', k.starts_at, 'ends_at', k.ends_at, 'status', k.status,
               'customer_name', k.customer_name, 'service_name', s.name) order by k.starts_at)
      from (select * from public.bookings k
            where k.business_id = b.id and k.status <> 'cancelled' and k.starts_at > now() - interval '30 days'
            order by k.starts_at limit 1000) k
      join public.services s on s.id = k.service_id), '[]'::jsonb))
  from public.businesses b where b.calendar_token = p_token;
$$;
