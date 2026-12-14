-- A customer can move their own booking to another free time from the private
-- link. The booking keeps its id (so the link keeps working) and goes back to
-- "pending" for the shop to confirm again.
--
-- The new time goes through book_slot() itself, so every rule (opening hours,
-- break, days off, 15-minute grid, lead time, overlaps, plan limit, anti-spam)
-- applies exactly as for a new booking. Everything runs in one transaction:
-- if the new time is refused, the booking stays where it was.

drop function public.customer_booking(uuid);
create function public.customer_booking(p_id uuid)
returns table (business_name text, business_slug text, timezone text, service_name text,
               duration_min int, price_cents int, starts_at timestamptz, status text, service_id uuid)
language sql stable security definer set search_path = '' as $$
  select b.name, b.slug, b.timezone, s.name, s.duration_min, s.price_cents, k.starts_at, k.status, s.id
  from public.bookings k
  join public.businesses b on b.id = k.business_id
  join public.services s on s.id = k.service_id
  where k.id = p_id;
$$;

create function public.reschedule_customer_booking(p_id uuid, p_start timestamptz)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  k public.bookings;
  probe public.bookings;
  slug text;
  probe_id uuid;
begin
  select * into k from public.bookings where id = p_id for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if k.status = 'cancelled' then raise exception 'booking_cancelled' using errcode = 'P0001'; end if;
  if k.starts_at <= now() then raise exception 'booking_started' using errcode = 'P0001'; end if;
  select b.slug into slug from public.businesses b where b.id = k.business_id;

  -- Free the current time, let book_slot check and reserve the new one,
  -- then move this booking there and drop the temporary row.
  update public.bookings set status = 'cancelled' where id = p_id;
  probe_id := public.book_slot(slug, k.service_id, p_start, k.customer_name, k.customer_email);
  select * into probe from public.bookings where id = probe_id;
  delete from public.bookings where id = probe_id;
  update public.bookings set starts_at = probe.starts_at, ends_at = probe.ends_at, status = 'pending' where id = p_id;
  return p_id;
end $$;

revoke execute on function public.customer_booking(uuid) from public;
revoke execute on function public.reschedule_customer_booking(uuid, timestamptz) from public;
grant execute on function public.customer_booking(uuid) to anon, authenticated;
grant execute on function public.reschedule_customer_booking(uuid, timestamptz) to anon, authenticated;
