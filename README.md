# Slotwise — online booking for small businesses (concept SaaS)

A booking app for barbers, studios and small clinics: the owner sets up services and opening hours, customers book on a public page without an account, and the owner confirms requests and follows the week on a dashboard.

> **Concept project by Cristian Costea — Slotwise is not a real business.**

![Slotwise: public booking page on a laptop and a phone](docs/screenshot.jpg)

Built with **Next.js 16** (App Router, Cache Components, Server Actions), **TypeScript**, **Tailwind CSS 4**, **Zod** and **Supabase** (Auth, PostgreSQL, row level security). Subscriptions with **Stripe** (test mode: Checkout, signed webhook, Customer Portal). Tested with **Vitest** and **Playwright**.

## What it does

**Owner (signed in)**
- sign up and sign in with email and password; a demo account is on the sign-in page;
- onboarding: business name, public link (`/b/<slug>`), time zone, default opening hours;
- services: add, edit, hide (name, duration, price);
- bookings:
  - a list (upcoming / past / all), filtered by status and searchable by customer name or email, and a week view, day by day, that prints on one page;
  - confirm or cancel requests, and see which ones the customer moved;
  - keep a private note on any booking, shown in the list, the week view and today's bookings on the dashboard (the customer never sees it, and it stays out of the calendar feed);
  - add a booking taken by phone or at the counter (confirmed at once, email optional), or move one when the customer phones;
  - export everything as CSV, with notes and the bookings you added yourself marked (opens in Excel or Google Sheets);
- the menu shows how many requests are waiting to be confirmed;
- dashboard: today’s bookings at the top, bookings per week (last 8 weeks), most booked services, upcoming bookings, revenue expected this month;
- settings:
  - shop details, and opening hours per weekday with an optional daily break;
  - days off (holidays and closures, shown as closed on the booking page);
  - a private calendar feed to subscribe to in Google Calendar, Outlook or Apple Calendar (no customer emails in it; a new link turns the old one off);
  - plan and monthly usage (Free = 20 bookings a month);
- plan: upgrade to Pro through Stripe Checkout, manage or cancel it in Stripe's Customer Portal.

**Customer (no account)** — `/b/<slug>`: service → day → free time → name and email → confirmation with an email preview, an **Add to calendar** file (.ics, works with Google, Apple and Outlook calendars) and a private link where the customer can see the booking, move it to another free time (it goes back to the shop for confirmation) or cancel it.

**Admin** — a separate role that sees every business and its plan.

## How the database protects the data

The rules live in Postgres, not only in the screens (`supabase/migrations/`):

- **Row level security on every table.** Owners read and change only their own business, services, hours and bookings; an admin role can read all businesses.
- **No double bookings, ever.** An exclusion constraint (`btree_gist`) refuses two live bookings of one business whose times overlap, even if two customers press the button in the same millisecond.
- **Customers book only through `book_slot()`.** The function checks the service, the opening hours and the break, the 15-minute grid, a 30-minute lead time, a limit of 60 days ahead, the owner's days off, the Free plan limit and an anti-spam rule (at most 3 unconfirmed future requests per email per shop), then inserts. Anonymous visitors cannot read or write any table directly.
- **A booking keeps its price and length.** Both are fixed when the booking is made, so changing a service later does not rewrite past bookings or the month's expected revenue.
- **Owners cannot change their own plan.** Column privileges allow updates to name, link and time zone only; the plan and the Stripe ids change only in the Stripe webhook.
- **The shared demo login cannot be hijacked.** A trigger on `auth.users` refuses any change to the demo account's password, email or phone, even through a direct call to Supabase Auth from the browser.
- **The customer's private link is a random id.** `customer_booking()`, `cancel_customer_booking()` and `reschedule_customer_booking()` act on that one booking only. A move runs every `book_slot()` check inside one transaction, so a refused time changes nothing.
- **Phone bookings are the owner's, and only the owner's.** `owner_add_booking()` and `owner_move_booking()` work only for the signed-in owner's shop and cannot be called by anonymous visitors. They may go outside opening hours, but never on top of another booking or in the past.
- **The public page sees only public data.** `public_business()` returns the name, hours and active services — no ids of Stripe, no emails.

These rules were tested in SQL as the anonymous role, as an owner and as a second owner (overlap refused, closed hours refused, past times refused, the 21st booking of the month refused on Free, a 4th unconfirmed request from the same email refused, other owners' bookings invisible, another owner or an anonymous visitor unable to add or move a booking).

## Payments (Stripe, test mode)

- **Upgrade:** a Server Action creates a Checkout Session for the Pro price, tagged with the business id. The redirect back to the app changes nothing: only the webhook does.
- **Webhook** (`/api/stripe/webhook`): checks the `Stripe-Signature` header against the raw body first (an unsigned or edited request gets a 400), records each event id once (retries are not applied twice), then **fetches the subscription from Stripe** instead of trusting the event body, so events that arrive out of order still end in the right plan. `active`, `trialing` and `past_due` keep Pro; anything else is Free.
- **Customer Portal:** change card, see invoices, cancel at the end of the period (shown on the plan card).
- **Keys stay on the server.** None is prefixed `NEXT_PUBLIC_`; the app refuses a live key (`sk_live_`), and the Supabase secret key is used only inside the webhook. Without the keys the app runs normally and the button says *payments off*.
- **Demo:** card `4242 4242 4242 4242`, any future date, any CVC. *Reset demo data* also cancels the demo shop's test subscription.

### Turning payments on

1. Stripe dashboard (test mode): create a product **Slotwise Pro** with a recurring price (e.g. €9/month) and copy its `price_...` id; save the default Customer Portal settings once.
2. Add to `.env.local` (locally) or to the hosting's environment variables: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PRO`, `SUPABASE_SECRET_KEY`, `SITE_URL`.
3. Webhook endpoint `https://<your-domain>/api/stripe/webhook` with the events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`; put its signing secret in `STRIPE_WEBHOOK_SECRET`. Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook` prints a `whsec_...` to use instead.

## Tests

```bash
npm run check       # type check + lint + unit tests
npm run test:e2e    # Playwright, against the demo shop (uses the installed Chrome)
```

- **Unit (Vitest):**
  - plan rules for every subscription status, and the refusal of live Stripe keys;
  - webhook signature checks (missing, wrong secret, body edited after signing, unhandled event);
  - booking error messages;
  - the calendar file and the owner's feed (times, escaping, line folding, several events, tentative requests);
  - the CSV export (quoting, formula injection, time zones);
  - turning a time typed by the owner into the exact moment in the shop's time zone, including the days the clocks change, and the calendar arithmetic behind the week view, the booking page's days and the monthly usage meter;
  - the 15-minute grid for opening hours, and which subscriptions go to the Customer Portal instead of a new checkout.
- **End to end (Playwright, desktop + phone):**
  - *customer:* books without an account (the name and email are checked on the server) and downloads the calendar file; two customers pick the same time and the second is refused; cancels their own booking from the private link and the time is offered again; moves it to another free time, and the owner sees it marked as moved;
  - *owner:* confirms a request; adds a phone booking after closing time (a second one at an overlapping time is refused) and moves it; keeps a private note on a booking and removes it; searches by customer name; opens the week view and moves between weeks; sees today's bookings on the dashboard and the number of requests waiting in the menu;
  - *settings:* adds a service; opens and closes a day; sets a daily break (those times disappear from the booking page) and turns it off; adds a day off (the day turns closed on the booking page) and removes it; reads the private calendar feed and makes a new link (the old one answers 404); resets the demo; signs out;
  - *access:* exports the bookings as CSV (a signed-out visitor cannot); signed-out visitors are sent to sign in; unknown booking pages and malformed private links answer with a real 404; the upgrade button reaches Stripe Checkout (runs only when test keys are set).
  - *accessibility:* axe-core checks every public and owner page against WCAG 2.1 AA, including the private booking page with the "Change the time" form open.
  - A setup step resets the demo data before each run.

## Run locally

```bash
cp .env.example .env.local   # Supabase URL + publishable key
npm install
npm run dev                  # http://localhost:3000
```

Apply the migrations in `supabase/migrations/` to a Supabase project (SQL editor or `supabase db push`). The demo seed creates the demo owner and **Demo Barber Studio** with eight weeks of bookings:

- booking page: `/b/demo-barber`
- owner sign-in: `demo@slotwise.test` / `slotwise-demo` (public on purpose; *Settings → Reset demo data* puts everything back)

Every page query runs as the signed-in user or as anon, so row level security always applies. The only exception is the Stripe webhook, which uses the Supabase secret key after the signature check.

## Project structure

```
src/proxy.ts                    refreshes the session cookie, keeps signed-out visitors out of /app,
                                answers 404 for unknown booking pages before the page streams
src/lib/billing.ts              Stripe configuration and the subscription -> plan rules
src/app/api/stripe/webhook/     signed Stripe webhook
src/app/app/billing-actions.ts  Checkout and Customer Portal
src/lib/dal.ts                  data access layer: the only place that reads the session
src/lib/supabase/               Supabase clients for the server (signed-in user, anon, webhook)
src/app/(auth)/                 sign in, sign up, server actions
src/app/app/                    owner area: dashboard, bookings, services, settings, admin
src/app/b/[slug]/               public booking page (client widget calling the booking functions)
supabase/migrations/            schema, RLS, booking functions, demo seed, billing
tests/unit, tests/e2e           Vitest and Playwright tests
```

## Status

- [x] Stage 1: schema, row level security, booking functions, demo seed
- [x] Stage 2: auth, onboarding, services
- [x] Stage 3: public booking page and free-slot logic
- [x] Stage 4: dashboard and chart
- [x] Stage 5: Stripe Checkout, webhook and Customer Portal (code done; switched on when the test keys are added)
- [x] Stage 6: Playwright and unit tests
- [ ] Deploy (Vercel)
- [ ] Stage 7: screenshots, case study

Known gaps: Google sign-in needs a Google OAuth client in the Supabase dashboard; confirmation emails are shown on screen, not sent.
