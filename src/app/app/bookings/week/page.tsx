import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { requireBusiness } from '@/lib/dal';
import { dayLabel, todayIn } from '@/lib/format';
import { localStamp } from '@/lib/csv';
import { zonedTimeToUtc } from '@/lib/tz';
import { addDays, mondayOf, parseDay } from '@/lib/week';
import { PrintButton } from './print-button';

export const metadata: Metadata = { title: 'Week' };

export default function WeekPage(props: PageProps<'/app/bookings/week'>) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Week</h1>
          <p className="mt-1 text-slate-600">Every booking of the week, day by day. Cancelled ones are left out.</p>
        </div>
        <div className="flex shrink-0 gap-2 print:hidden">
          <PrintButton />
          <Link href="/app/bookings" className="btn-ghost">List view</Link>
        </div>
      </header>
      <Suspense fallback={<div className="card h-64 animate-pulse" />}>
        <Week searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Week({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { business, supabase } = await requireBusiness();
  const tz = business.timezone;
  const today = todayIn(tz);
  const monday = mondayOf(parseDay(sp.start) ?? today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  const [{ data: bookings }, { data: hours }, { data: daysOff }] = await Promise.all([supabase
    .from('bookings')
    .select('id, customer_name, starts_at, status, note, services(name, duration_min)')
    .eq('business_id', business.id)
    .neq('status', 'cancelled')
    .gte('starts_at', zonedTimeToUtc(monday, '00:00', tz).toISOString())
    .lt('starts_at', zonedTimeToUtc(addDays(monday, 7), '00:00', tz).toISOString())
    .order('starts_at'),
    supabase.from('working_hours').select('weekday').eq('business_id', business.id),
    supabase.from('days_off').select('starts_on, ends_on').eq('business_id', business.id).lte('starts_on', days[6]).gte('ends_on', monday),
  ]);
  const openWeekdays = new Set((hours ?? []).map((h) => h.weekday));
  // days[i] is a Monday + i, so its ISO weekday is i + 1.
  const closedLabel = (day: string, i: number) =>
    (daysOff ?? []).some((o) => day >= o.starts_on && day <= o.ends_on) ? 'Day off' : openWeekdays.has(i + 1) ? null : 'Closed';

  const byDay = new Map<string, NonNullable<typeof bookings>>();
  for (const b of bookings ?? []) {
    const day = localStamp(b.starts_at, tz).slice(0, 10);
    byDay.set(day, [...(byDay.get(day) ?? []), b]);
  }
  const total = bookings?.length ?? 0;
  const pending = (bookings ?? []).filter((b) => b.status === 'pending').length;

  return (
    <>
      <nav aria-label="Change week" className="flex flex-wrap items-center gap-2 print:block">
        <Link href={`/app/bookings/week?start=${addDays(monday, -7)}`} className="btn-ghost px-3 py-2 print:hidden">← Previous week</Link>
        {monday !== mondayOf(today) && <Link href="/app/bookings/week" className="btn-ghost px-3 py-2 print:hidden">This week</Link>}
        <Link href={`/app/bookings/week?start=${addDays(monday, 7)}`} className="btn-ghost px-3 py-2 print:hidden">Next week →</Link>
        <p className="w-full text-sm text-slate-600 sm:ml-auto sm:w-auto" aria-live="polite">
          <span className="hidden font-semibold text-ink print:inline">{business.name} · </span>{dayLabel(monday)} – {dayLabel(days[6])}: {total} {total === 1 ? 'booking' : 'bookings'}{pending ? `, ${pending} to confirm` : ''}
        </p>
      </nav>

      <ol className="grid gap-3 lg:grid-cols-7 print:grid-cols-7 print:gap-1">
        {days.map((day, i) => {
          const list = byDay.get(day) ?? [];
          const isToday = day === today;
          return (
            <li key={day} className={`card p-3 lg:p-2 ${isToday ? 'ring-2 ring-brand-500' : ''}`} aria-label={`${dayLabel(day)}${isToday ? ', today' : ''}: ${list.length} ${list.length === 1 ? 'booking' : 'bookings'}`}>
              <h2 className="text-sm font-semibold lg:px-0.5">{dayLabel(day)}{isToday && <span className="ml-1 font-normal text-brand-700">· today</span>}</h2>
              {list.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">{closedLabel(day, i) ?? 'Nothing booked'}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {list.map((b) => {
                    const service = Array.isArray(b.services) ? b.services[0] : b.services;
                    return (
                      <li key={b.id} className={`rounded-lg border-l-4 bg-slate-50 px-2 py-1.5 text-sm lg:px-1.5 lg:text-[13px] ${b.status === 'pending' ? 'border-amber-400' : 'border-emerald-500'}`}>
                        <span className="font-semibold tabular-nums">{localStamp(b.starts_at, tz).slice(11)}</span>{' '}
                        <span className="[overflow-wrap:anywhere] lg:block">{b.customer_name}</span>
                        <span className="block text-xs text-slate-500">
                          {service?.name}{b.status === 'pending' ? ' · To confirm' : ''}
                        </span>
                        {b.note && <span className="mt-1 block whitespace-pre-line text-xs italic text-slate-700 [overflow-wrap:anywhere]"><span className="sr-only">Note: </span>{b.note}</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
