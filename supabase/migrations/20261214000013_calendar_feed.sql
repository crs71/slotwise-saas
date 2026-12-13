-- Calendar feed: every shop gets a secret token. The owner subscribes to
-- /calendar/<token> in Google Calendar, Outlook or Apple Calendar and sees the
-- bookings there. The feed has customer names but never their emails.

alter table public.businesses add column calendar_token uuid not null default gen_random_uuid();
create unique index businesses_calendar_token_key on public.businesses (calendar_token);
-- (owners cannot update it directly: only name, slug and timezone are granted)

create function public.calendar_feed(p_token uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', b.name,
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', k.id, 'starts_at', k.starts_at, 'ends_at', k.ends_at, 'status', k.status,
               'customer_name', k.customer_name, 'service_name', s.name) order by k.starts_at)
      from (select * from public.bookings k
            where k.business_id = b.id and k.status <> 'cancelled' and k.starts_at > now() - interval '30 days'
            order by k.starts_at limit 1000) k
      join public.services s on s.id = k.service_id), '[]'::jsonb))
  from public.businesses b where b.calendar_token = p_token;
$$;

-- A new token: the old link stops working at once.
create function public.reset_calendar_token()
returns uuid
language sql volatile security definer set search_path = '' as $$
  update public.businesses set calendar_token = gen_random_uuid()
  where owner_id = (select auth.uid())
  returning calendar_token;
$$;

revoke execute on function public.calendar_feed(uuid) from public;
revoke execute on function public.reset_calendar_token() from public, anon;
grant execute on function public.calendar_feed(uuid) to anon, authenticated;
grant execute on function public.reset_calendar_token() to authenticated;
