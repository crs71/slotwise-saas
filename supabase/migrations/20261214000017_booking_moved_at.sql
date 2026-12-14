-- When a customer moves their booking, the owner should see it in the list:
-- otherwise a new time simply appears. moved_at is set by
-- reschedule_customer_booking() only; owners can read it, nobody writes it directly.

alter table public.bookings add column moved_at timestamptz;

create or replace function public.reschedule_customer_booking(p_id uuid, p_start timestamptz)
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
  update public.bookings
     set starts_at = probe.starts_at, ends_at = probe.ends_at, status = 'pending', moved_at = now()
   where id = p_id;
  return p_id;
end $$;
