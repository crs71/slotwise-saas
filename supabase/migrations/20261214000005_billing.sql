-- Stage 5: Stripe billing.
--
-- The Stripe webhook is the only writer of the plan. It runs on the server with
-- the Supabase secret key; owners still cannot change plan or Stripe columns
-- (see the column grants in the first migration).

alter table public.businesses
  add column subscription_status text,
  add column current_period_end  timestamptz,
  add column cancel_at_period_end boolean not null default false;

-- Every Stripe event is recorded once, so a retried delivery is not applied twice.
create table public.stripe_events (
  id          text primary key,
  type        text not null,
  received_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;
-- No policies and no grants: only the server (secret key) can touch it.
revoke all on public.stripe_events from anon, authenticated;
