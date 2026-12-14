import { Suspense } from 'react';
import type { Metadata } from 'next';
import { billingEnabled } from '@/lib/billing';
import { FREE_MONTHLY_LIMIT, requireBusiness } from '@/lib/dal';
import { formatDate, todayIn } from '@/lib/format';
import { openPortal, startCheckout } from '../billing-actions';
import { BusinessForm } from '../business-form';
import { resetDemo, updateBusiness } from '../actions';
import { HoursForm } from './hours-form';
import { DaysOff } from './days-off';
import { CalendarFeed } from './calendar-feed';
import { headers } from 'next/headers';

export const metadata: Metadata = { title: 'Settings & plan' };

export default function SettingsPage({ searchParams }: PageProps<'/app/settings'>) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Settings &amp; plan</h1>
        <p className="mt-1 text-slate-600">Your shop, your week and what your plan includes.</p>
      </header>
      <Suspense fallback={<div className="card h-96 animate-pulse" />}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function monthStartIso(timeZone: string) {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' }).format(new Date()).split('-');
  return `${y}-${m}-01T00:00:00Z`; // close enough for a usage meter; the database enforces the exact limit
}

type Search = Promise<Record<string, string | string[] | undefined>>;

const NOTICES: Record<string, { tone: 'ok' | 'warn'; text: string }> = {
  success: { tone: 'ok', text: 'Payment received. Your plan switches to Pro as soon as Stripe confirms it (usually a few seconds; refresh if it still says Free).' },
  cancelled: { tone: 'warn', text: 'Checkout was cancelled. Nothing was charged.' },
  off: { tone: 'warn', text: 'Payments are not configured on this server yet.' },
  error: { tone: 'warn', text: 'Stripe did not return a checkout page. Please try again.' },
};

async function Settings({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const noticeKey = String(sp.checkout ?? sp.billing ?? '');
  const notice = NOTICES[noticeKey];
  const { business, supabase } = await requireBusiness();
  const payments = billingEnabled();
  const today = todayIn(business.timezone);
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host')}`;
  const [{ data: hours }, { count }, { data: daysOff }] = await Promise.all([
    supabase.from('working_hours').select('weekday, opens_at, closes_at, break_start, break_end').eq('business_id', business.id),
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('business_id', business.id)
      .neq('status', 'cancelled').gte('starts_at', monthStartIso(business.timezone)),
    supabase.from('days_off').select('id, starts_on, ends_on, note').eq('business_id', business.id).gte('ends_on', today).order('starts_on'),
  ]);
  const used = count ?? 0;
  const pct = Math.min(100, Math.round((used / FREE_MONTHLY_LIMIT) * 100));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card">
        <h2 className="mb-4 font-semibold">Shop details</h2>
        <BusinessForm action={updateBusiness} submitLabel="Save details" initial={{ name: business.name, slug: business.slug, timezone: business.timezone }} />
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">Opening hours</h2>
        <HoursForm hours={hours ?? []} />
        <p className="mt-3 text-xs text-slate-500">Customers can book in 15-minute steps, at least 30 minutes ahead.</p>
      </section>

      <section className="card lg:col-span-2" aria-labelledby="days-off-title">
        <h2 id="days-off-title" className="font-semibold">Days off</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">Holidays or closures. The booking page shows these days as closed. Bookings you already have are kept.</p>
        <DaysOff daysOff={daysOff ?? []} today={today} />
      </section>

      <section className="card lg:col-span-2" aria-labelledby="calendar-title">
        <h2 id="calendar-title" className="font-semibold">Calendar sync</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">See your bookings in Google Calendar, Outlook or Apple Calendar. Subscribe once with this private link.</p>
        <CalendarFeed url={`${origin}/calendar/${business.calendar_token}.ics`} />
      </section>

      {notice && (
        <p role="status" className={`rounded-xl border p-3 text-sm lg:col-span-2 ${notice.tone === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
          {notice.text}
        </p>
      )}

      <section className="card lg:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">Plan: {business.plan === 'pro' ? 'Pro' : 'Free'}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {business.plan === 'pro' ? 'Unlimited bookings.' : `Free covers ${FREE_MONTHLY_LIMIT} bookings a month. Pro removes the limit.`}
            </p>
            {business.plan === 'pro' && business.current_period_end && (
              <p className="mt-1 text-sm text-slate-600">
                {business.cancel_at_period_end ? 'Ends on ' : 'Renews on '}{formatDate(business.current_period_end, business.timezone)}
                {business.subscription_status === 'past_due' && ' · payment failed, Stripe is retrying the card'}
              </p>
            )}
          </div>
          {!payments ? (
            <button type="button" className="btn-primary" disabled title="Stripe keys are not set on this server">
              Upgrade to Pro (payments off)
            </button>
          ) : business.plan === 'pro' && business.stripe_customer_id ? (
            <form action={openPortal}><button className="btn-ghost">Manage subscription</button></form>
          ) : (
            <form action={startCheckout}><button className="btn-primary">Upgrade to Pro, €9/month</button></form>
          )}
        </div>
        {payments && business.plan !== 'pro' && (
          <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
            Demo: Stripe runs in test mode, no real money moves. Use card <span className="font-mono">4242 4242 4242 4242</span>, any future date, any CVC.
          </p>
        )}
        {business.plan !== 'pro' && (
          <div className="mt-4">
            <div className="flex justify-between text-sm"><span>This month</span><span className="tabular-nums">{used} / {FREE_MONTHLY_LIMIT}</span></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" role="meter" aria-valuemin={0} aria-valuemax={FREE_MONTHLY_LIMIT} aria-valuenow={used} aria-label="Bookings used this month">
              <div className={`h-full rounded-full ${pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-brand-600'}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-500">When the limit is reached, the booking page politely refuses new bookings until next month.</p>
          </div>
        )}
      </section>

      {business.is_demo && (
        <section className="card border-dashed lg:col-span-2">
          <h2 className="font-semibold">Demo data</h2>
          <p className="mt-1 text-sm text-slate-600">Puts the demo shop back as it was: five services, about eight weeks of bookings, the usual hours.</p>
          <form action={resetDemo} className="mt-3"><button className="btn-ghost">Reset demo data</button></form>
        </section>
      )}
    </div>
  );
}
