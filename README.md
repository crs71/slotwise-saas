# Slotwise — online booking for small businesses (concept SaaS)

A booking app for barbers, studios and small clinics: the owner sets up services and opening hours, customers book on a public page without an account, and the owner confirms requests and follows the week on a dashboard.

> **Concept project by Cristian Costea — Slotwise is not a real business.**

Built with **Next.js 16** (App Router, Cache Components, Server Actions), **TypeScript**, **Tailwind CSS 4**, **Zod** and **Supabase** (Auth, PostgreSQL, row level security). Payments with **Stripe** (test mode) are the next stage.

## What it does

**Owner (signed in)**
- sign up and sign in with email and password; a demo account is on the sign-in page;
- onboarding: business name, public link (`/b/<slug>`), time zone, default opening hours;
- services: add, edit, hide (name, duration, price);
- bookings: upcoming / past / all, filter by status, confirm or cancel;
- dashboard: bookings per week (last 8 weeks), most booked services, upcoming bookings, revenue expected this month;
- settings: shop details, opening hours per weekday, plan and monthly usage (Free = 20 bookings a month).

**Customer (no account)** — `/b/<slug>`: service → day → free time → name and email → confirmation with an email preview.

**Admin** — a separate role that sees every business and its plan.

## How the database protects the data

The rules live in Postgres, not only in the screens (`supabase/migrations/`):

- **Row level security on every table.** Owners read and change only their own business, services, hours and bookings; an admin role can read all businesses.
- **No double bookings, ever.** An exclusion constraint (`btree_gist`) refuses two live bookings of one business whose times overlap, even if two customers press the button in the same millisecond.
- **Customers book only through `book_slot()`.** The function checks the service, the opening hours, the 15-minute grid, a 30-minute lead time and the Free plan limit, then inserts. Anonymous visitors cannot read or write any table directly.
- **Owners cannot change their own plan.** Column privileges allow updates to name, link and time zone only; the plan and the Stripe ids are for the server (the Stripe webhook, next stage).
- **The public page sees only public data.** `public_business()` returns the name, hours and active services — no ids of Stripe, no emails.

These rules were tested in SQL as the anonymous role, as an owner and as a second owner (overlap refused, closed hours refused, past times refused, the 21st booking of the month refused on Free, other owners' bookings invisible).

## Run locally

```bash
cp .env.example .env.local   # Supabase URL + publishable key
npm install
npm run dev                  # http://localhost:3000
```

Apply the migrations in `supabase/migrations/` to a Supabase project (SQL editor or `supabase db push`). The demo seed creates the demo owner and **Demo Barber Studio** with eight weeks of bookings:

- booking page: `/b/demo-barber`
- owner sign-in: `demo@slotwise.test` / `slotwise-demo` (public on purpose; *Settings → Reset demo data* puts everything back)

There is no service-role key in the app: every query runs as the signed-in user or as anon, so row level security always applies.

## Project structure

```
src/proxy.ts                    refreshes the session cookie, keeps signed-out visitors out of /app
src/lib/dal.ts                  data access layer: the only place that reads the session
src/lib/supabase/               server and browser Supabase clients
src/app/(auth)/                 sign in, sign up, server actions
src/app/app/                    owner area: dashboard, bookings, services, settings, admin
src/app/b/[slug]/               public booking page (client widget calling the booking functions)
supabase/migrations/            schema, RLS, booking functions, demo seed
```

## Status

- [x] Stage 1: schema, row level security, booking functions, demo seed
- [x] Stage 2: auth, onboarding, services
- [x] Stage 3: public booking page and free-slot logic
- [x] Stage 4: dashboard and chart
- [ ] Stage 5: Stripe Checkout, webhook and Customer Portal (test mode)
- [ ] Stage 6: Playwright tests, deploy
- [ ] Stage 7: screenshots, case study

Known gaps: Google sign-in needs a Google OAuth client in the Supabase dashboard; confirmation emails are shown on screen, not sent; an unknown `/b/<slug>` shows the not-found page but streams with status 200.
