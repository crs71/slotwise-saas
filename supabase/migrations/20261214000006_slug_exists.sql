-- A cheap check the proxy runs before the public booking page renders, so an
-- unknown /b/<slug> answers with a real 404 status instead of a streamed 200.
create function public.business_slug_exists(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.businesses where slug = lower(p_slug));
$$;
revoke execute on function public.business_slug_exists(text) from public;
grant execute on function public.business_slug_exists(text) to anon, authenticated;
