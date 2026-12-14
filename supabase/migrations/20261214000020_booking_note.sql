-- A private note the owner keeps on a booking ("prefers a short fade").
-- Only the owner sees it: RLS limits bookings to their shop, the customer's
-- private page and the calendar feed select their own columns and leave it out.

alter table public.bookings add column note text
  check (note is null or char_length(note) <= 500);

grant update (note) on public.bookings to authenticated;
