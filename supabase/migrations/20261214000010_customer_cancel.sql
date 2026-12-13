-- A customer can see and cancel their own booking from the link on the
-- confirmation screen (/booking/<id>). The booking id is a random UUID
-- (122 random bits) that only the customer and the shop owner know: the
-- public page never exposes booking ids. Cancelling a time frees it again.

create function public.customer_booking(p_id uuid)
returns table (business_name text, business_slug text, timezone text, service_name text,
               duration_min int, price_cents int, starts_at timestamptz, status text)
language sql stable security definer set search_path = '' as $$
  select b.name, b.slug, b.timezone, s.name, s.duration_min, s.price_cents, k.starts_at, k.status
  from public.bookings k
  join public.businesses b on b.id = k.business_id
  join public.services s on s.id = k.service_id
  where k.id = p_id;
$$;

create function public.cancel_customer_booking(p_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare k public.bookings;
begin
  select * into k from public.bookings where id = p_id for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if k.status = 'cancelled' then return; end if;  -- cancelling twice is harmless
  if k.starts_at <= now() then raise exception 'booking_started' using errcode = 'P0001'; end if;
  update public.bookings set status = 'cancelled' where id = p_id;
end $$;

revoke execute on function public.customer_booking(uuid) from public;
revoke execute on function public.cancel_customer_booking(uuid) from public;
grant execute on function public.customer_booking(uuid) to anon, authenticated;
grant execute on function public.cancel_customer_booking(uuid) to anon, authenticated;
