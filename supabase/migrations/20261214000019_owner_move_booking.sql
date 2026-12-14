-- The owner can move a booking (the customer phoned to change it). Same
-- freedom as owner_add_booking: any time the owner chooses, but two bookings
-- can never overlap (exclusion constraint) and a cancelled or started booking
-- stays where it is. Only the signed-in owner, only for their own shop.

create function public.owner_move_booking(p_id uuid, p_start timestamptz)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  k public.bookings;
  dur interval;
begin
  select bk.* into k from public.bookings bk
    join public.businesses b on b.id = bk.business_id
   where bk.id = p_id and b.owner_id = auth.uid()
   for update of bk;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if k.status = 'cancelled' then raise exception 'booking_cancelled' using errcode = 'P0001'; end if;
  if k.starts_at <= now() then raise exception 'booking_started' using errcode = 'P0001'; end if;
  if p_start < now() then raise exception 'slot_in_past' using errcode = 'P0001'; end if;
  dur := k.ends_at - k.starts_at;
  begin
    update public.bookings set starts_at = p_start, ends_at = p_start + dur where id = p_id;
  exception when exclusion_violation then
    raise exception 'slot_taken' using errcode = 'P0001';
  end;
end $$;

revoke execute on function public.owner_move_booking(uuid, timestamptz) from public, anon;
grant execute on function public.owner_move_booking(uuid, timestamptz) to authenticated;
