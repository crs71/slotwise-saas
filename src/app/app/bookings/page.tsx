import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { requireBusiness } from '@/lib/dal';
import { dateTime, money } from '@/lib/format';
import { setBookingStatus } from '../actions';
import { todayIn } from '@/lib/format';
import { AddBooking } from './add-booking';
import { MoveBooking } from './move-booking';
import { BookingNote } from './booking-note';
import { localStamp } from '@/lib/csv';

export const metadata: Metadata = { title: 'Bookings' };

const VIEWS = { upcoming: 'Upcoming', past: 'Past', all: 'All' } as const;
const STATUSES = { any: 'Any status', pending: 'To confirm', confirmed: 'Confirmed', cancelled: 'Cancelled' } as const;
type View = keyof typeof VIEWS;
type Status = keyof typeof STATUSES;

const BADGE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-800 ring-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  cancelled: 'bg-slate-100 text-slate-500 ring-slate-200',
};
const BADGE_LABEL: Record<string, string> = { pending: 'To confirm', confirmed: 'Confirmed', cancelled: 'Cancelled' };
/** The list stops here; the search and the filters reach the rest. */
const LIMIT = 100;

export default function BookingsPage(props: PageProps<'/app/bookings'>) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Bookings</h1>
          <p className="mt-1 text-slate-600">New requests wait for you as “To confirm”. Cancelling frees the time again.</p>
        </div>
        {/* A plain link: the browser downloads the file, no client JavaScript needed. */}
        <div className="flex shrink-0 gap-2">
          <Link href="/app/bookings/week" className="btn-ghost">Week view</Link>
          <a href="/app/bookings/export" download className="btn-ghost">Export CSV</a>
        </div>
      </header>
      <Suspense fallback={<div className="card h-64 animate-pulse" />}>
        <Bookings searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Bookings({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const view: View = sp.view === 'past' || sp.view === 'all' ? sp.view : 'upcoming';
  const status: Status = sp.status === 'pending' || sp.status === 'confirmed' || sp.status === 'cancelled' ? sp.status : 'any';
  // Search by customer name or email. Characters that mean something to the filter syntax are dropped.
  const q = typeof sp.q === 'string' ? sp.q.replace(/[%*,()\\:"']/g, ' ').trim().slice(0, 80) : '';
  const { business, supabase } = await requireBusiness();

  const now = new Date().toISOString();
  let query = supabase.from('bookings').select('id, customer_name, customer_email, starts_at, status, moved_at, added_by_owner, note, services(name, price_cents, duration_min)')
    .eq('business_id', business.id);
  if (view === 'upcoming') query = query.gte('starts_at', now).order('starts_at');
  else query = query.order('starts_at', { ascending: false });
  if (view === 'past') query = query.lt('starts_at', now);
  if (status !== 'any') query = query.eq('status', status);
  if (q) query = query.or(`customer_name.ilike.*${q}*,customer_email.ilike.*${q}*`);
  const [{ data: bookings }, { data: services }] = await Promise.all([
    query.limit(LIMIT),
    supabase.from('services').select('id, name, duration_min').eq('business_id', business.id).eq('active', true).order('name'),
  ]);

  const link = (v: View, s: Status) => `/app/bookings?view=${v}&status=${s}${q ? `&q=${encodeURIComponent(q)}` : ''}`;
  const pill = (active: boolean) => `rounded-full px-3 py-1 text-sm font-medium ${active ? 'bg-ink text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`;

  return (
    <>
      <AddBooking services={services ?? []} today={todayIn(business.timezone)} timezone={business.timezone} />
      <form role="search" action="/app/bookings" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="view" value={view} />
        <input type="hidden" name="status" value={status} />
        <label className="text-sm font-medium">Search by name or email
          <input type="search" name="q" defaultValue={q} maxLength={80} className="field mt-1 block w-64 max-w-full" />
        </label>
        <button className="btn-ghost px-3 py-2">Search</button>
        {q && <Link href={`/app/bookings?view=${view}&status=${status}`} className="py-2 text-sm font-medium text-slate-600 hover:text-ink">Clear</Link>}
      </form>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter bookings">
        {(Object.keys(VIEWS) as View[]).map((v) => <Link key={v} href={link(v, status)} className={pill(v === view)} aria-current={v === view ? 'true' : undefined}>{VIEWS[v]}</Link>)}
        <span className="mx-1 hidden w-px bg-slate-200 sm:block" />
        {(Object.keys(STATUSES) as Status[]).map((s) => <Link key={s} href={link(view, s)} className={pill(s === status)} aria-current={s === status ? 'true' : undefined}>{STATUSES[s]}</Link>)}
      </div>

      {!bookings?.length ? (
        <p className="card text-sm text-slate-500">{q ? `No bookings match “${q}” with these filters.` : 'No bookings match these filters.'}</p>
      ) : (
        <ul className="card divide-y divide-slate-100 p-0">
          {bookings.map((b) => {
            const svc = b.services as unknown as { name: string; price_cents: number; duration_min: number } | null;
            const future = b.starts_at >= now;
            return (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                <div className="w-full text-sm font-medium tabular-nums sm:w-40 sm:shrink-0">{dateTime(b.starts_at, business.timezone)}</div>
                <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                  <p className="font-medium">{b.customer_name} <span className="font-normal text-slate-500">· {svc?.name}</span></p>
                  <p className="truncate text-sm text-slate-500">{b.customer_email ?? 'No email'} · {svc ? `${svc.duration_min} min · ${money(svc.price_cents)}` : ''}</p>
                  {b.note && <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-700"><span className="font-medium">Note:</span> {b.note}</p>}
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${BADGE[b.status]}`}>{BADGE_LABEL[b.status]}</span>
                {b.added_by_owner && (
                  <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800 ring-1 ring-violet-200">Added by you</span>
                )}
                {b.moved_at && b.status !== 'cancelled' && (
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200" title={`Moved ${dateTime(b.moved_at, business.timezone)}`}>Moved by customer</span>
                )}
                {future && b.status !== 'cancelled' && (
                  <div className="flex gap-2">
                    {b.status === 'pending' && (
                      <form action={setBookingStatus}>
                        <input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="confirmed" />
                        <button className="btn-primary px-3 py-1.5">Confirm</button>
                      </form>
                    )}
                    <form action={setBookingStatus}>
                      <input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="cancelled" />
                      <button className="btn-ghost px-3 py-1.5">Cancel</button>
                    </form>
                  </div>
                )}
                {future && b.status !== 'cancelled' && (() => {
                  const [day, hm] = localStamp(b.starts_at, business.timezone).split(' ');
                  return <MoveBooking id={b.id} who={b.customer_name} day={day} time={hm} today={todayIn(business.timezone)} />;
                })()}
                <BookingNote id={b.id} who={b.customer_name} note={b.note} />
              </li>
            );
          })}
        </ul>
      )}
      {bookings && bookings.length === LIMIT && (
        <p className="text-sm text-slate-600">Showing the first {LIMIT} bookings. Use the search or the filters to find the others.</p>
      )}
    </>
  );
}
