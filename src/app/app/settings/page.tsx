import { Suspense } from 'react';
import type { Metadata } from 'next';
import { FREE_MONTHLY_LIMIT, requireBusiness } from '@/lib/dal';
import { BusinessForm } from '../business-form';
import { resetDemo, updateBusiness } from '../actions';
import { HoursForm } from './hours-form';

export const metadata: Metadata = { title: 'Settings & plan' };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Settings &amp; plan</h1>
        <p className="mt-1 text-slate-600">Your shop, your week and what your plan includes.</p>
      </header>
      <Suspense fallback={<div className="card h-96 animate-pulse" />}>
        <Settings />
      </Suspense>
    </div>
  );
}

function monthStartIso(timeZone: string) {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' }).format(new Date()).split('-');
  return `${y}-${m}-01T00:00:00Z`; // close enough for a usage meter; the database enforces the exact limit
}

async function Settings() {
  const { business, supabase } = await requireBusiness();
  const [{ data: hours }, { count }] = await Promise.all([
    supabase.from('working_hours').select('weekday, opens_at, closes_at').eq('business_id', business.id),
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('business_id', business.id)
      .neq('status', 'cancelled').gte('starts_at', monthStartIso(business.timezone)),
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

      <section className="card lg:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">Plan: {business.plan === 'pro' ? 'Pro' : 'Free'}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {business.plan === 'pro' ? 'Unlimited bookings.' : `Free covers ${FREE_MONTHLY_LIMIT} bookings a month. Pro removes the limit.`}
            </p>
          </div>
          <button type="button" className="btn-primary" disabled title="Payments are the next stage of the project">
            Upgrade to Pro — coming soon
          </button>
        </div>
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
          <p className="mt-1 text-sm text-slate-600">Puts the demo shop back as it was: five services, about five weeks of bookings, the usual hours.</p>
          <form action={resetDemo} className="mt-3"><button className="btn-ghost">Reset demo data</button></form>
        </section>
      )}
    </div>
  );
}
