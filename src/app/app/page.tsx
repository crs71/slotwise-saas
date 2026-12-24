import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { requireBusiness } from '@/lib/dal';
import { dateTime, dayLabel, money, time, todayIn } from '@/lib/format';
import { zonedTimeToUtc } from '@/lib/tz';
import { addDays, mondayOf } from '@/lib/week';
import { WeekChart } from './week-chart';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage(props: PageProps<'/app'>) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="mt-1 text-slate-600">Your bookings, week by week.</p>
      </header>
      <Suspense fallback={null}><ResetNotice searchParams={props.searchParams} /></Suspense>
      <Suspense fallback={<div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card h-24 animate-pulse" />)}</div>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function ResetNotice({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { reset } = await searchParams;
  return reset === '1' ? <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Demo data reset.</p> : null;
}

async function Dashboard() {
  const { business, supabase } = await requireBusiness();
  const tz = business.timezone;
  const now = new Date();
  const today = todayIn(tz);
  // Weeks start on Monday 00:00 on the shop's clock, as in the week view.
  const firstMonday = addDays(mondayOf(today), -7 * 7); // 8 weeks including this one
  const from = zonedTimeToUtc(firstMonday, '00:00', tz);

  // No end date: the month's revenue and the requests to confirm can be further than two weeks away.
  const { data } = await supabase.from('bookings')
    .select('id, starts_at, status, customer_name, note, services(name, price_cents)')
    .eq('business_id', business.id).gte('starts_at', from.toISOString())
    .order('starts_at').limit(1000);
  const bookings = (data ?? []).map((b) => ({ ...b, service: b.services as unknown as { name: string; price_cents: number } | null }));
  const live = bookings.filter((b) => b.status !== 'cancelled');

  const weeks = Array.from({ length: 8 }, (_, i) => {
    const monday = addDays(firstMonday, i * 7);
    const start = zonedTimeToUtc(monday, '00:00', tz);
    const end = zonedTimeToUtc(addDays(monday, 7), '00:00', tz);
    const count = live.filter((b) => { const t = new Date(b.starts_at); return t >= start && t < end; }).length;
    return { label: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${monday}T00:00:00Z`)), count, current: i === 7 };
  });

  const monthKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: business.timezone, year: 'numeric', month: '2-digit' }).format(new Date(iso));
  const thisMonth = monthKey(now.toISOString());
  const monthRevenue = live.filter((b) => monthKey(b.starts_at) === thisMonth).reduce((sum, b) => sum + (b.service?.price_cents ?? 0), 0);
  const upcoming = live.filter((b) => new Date(b.starts_at) >= now);
  const twoWeeks = zonedTimeToUtc(addDays(today, 14), '00:00', tz);
  const nextTwoWeeks = upcoming.filter((b) => new Date(b.starts_at) < twoWeeks);
  const pending = upcoming.filter((b) => b.status === 'pending');
  const dayOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: business.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const todays = live.filter((b) => dayOf(b.starts_at) === today);

  const top = [...live.reduce((m, b) => m.set(b.service?.name ?? '—', (m.get(b.service?.name ?? '—') ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topMax = top[0]?.[1] ?? 1;

  const kpis = [
    { label: 'This week', value: String(weeks[7].count), hint: 'bookings' },
    { label: 'Upcoming', value: String(nextTwoWeeks.length), hint: 'next 2 weeks' },
    { label: 'To confirm', value: String(pending.length), hint: pending.length ? 'waiting for you' : 'all done' },
    { label: 'Expected this month', value: money(monthRevenue), hint: 'from bookings, not paid online' },
  ];

  return (
    <>
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Key numbers">
        {kpis.map((k) => (
          <div key={k.label} className="card">
            <p className="text-sm text-slate-500">{k.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{k.value}</p>
            <p className="mt-0.5 text-xs text-slate-500">{k.hint}</p>
          </div>
        ))}
      </section>

      <section className="card" aria-labelledby="today-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="today-h" className="font-semibold">Today, {dayLabel(today)}</h2>
          <p className="text-sm text-slate-500">{todays.length ? `${todays.length} booking${todays.length === 1 ? '' : 's'}` : ''}</p>
        </div>
        {todays.length ? (
          <ol className="mt-3 divide-y divide-slate-100">
            {todays.map((b) => {
              const done = new Date(b.starts_at) < now;
              return (
                <li key={b.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm ${done ? 'text-slate-500' : ''}`}>
                  <span className="w-14 font-semibold tabular-nums">{time(b.starts_at, business.timezone)}</span>
                  <span className="min-w-0 flex-1">{b.customer_name} <span className="text-slate-500">· {b.service?.name}</span>
                    {b.note && <span className="block whitespace-pre-line text-xs italic text-slate-600 [overflow-wrap:anywhere]"><span className="sr-only">Note: </span>{b.note}</span>}
                  </span>
                  {b.status === 'pending' && <span className="font-semibold text-amber-700">To confirm</span>}
                  {done && <span className="text-xs">started</span>}
                </li>
              );
            })}
          </ol>
        ) : <p className="mt-3 text-sm text-slate-500">Nothing booked for today.</p>}
        <Link href="/app/bookings/week" className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">See the whole week →</Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card">
          <h2 className="font-semibold">Bookings per week</h2>
          <p className="text-sm text-slate-500">Last 8 weeks, cancelled bookings left out.</p>
          <WeekChart weeks={weeks} />
        </section>
        <section className="card">
          <h2 className="font-semibold">Most booked services</h2>
          {top.length ? (
            <ul className="mt-4 space-y-3">
              {top.map(([name, n]) => (
                <li key={name}>
                  <div className="flex justify-between text-sm"><span>{name}</span><span className="tabular-nums text-slate-500">{n}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(n / topMax) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-slate-500">No bookings yet.</p>}
        </section>
      </div>

      <section className="card">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Next bookings</h2>
          <Link href="/app/bookings" className="text-sm font-semibold text-brand-700">See all →</Link>
        </div>
        {upcoming.length ? (
          <ul className="mt-3 divide-y divide-slate-100">
            {upcoming.slice(0, 5).map((b) => (
              <li key={b.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                <span className="font-medium tabular-nums">{dateTime(b.starts_at, business.timezone)}</span>
                <span className="text-slate-600">{b.customer_name} · {b.service?.name}</span>
                <span className={b.status === 'pending' ? 'font-semibold text-amber-700' : 'text-emerald-700'}>{b.status === 'pending' ? 'To confirm' : 'Confirmed'}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-slate-500">Nothing booked yet. Share your booking page link to get the first one.</p>}
      </section>
    </>
  );
}
