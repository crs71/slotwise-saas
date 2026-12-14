import { cache, Suspense } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { anonClient } from '@/lib/supabase/anon';
import { Logo } from '@/components/logo';
import { hhmm, WEEKDAYS } from '@/lib/format';
import { BookingWidget, type PublicBusiness } from './booking-widget';

// The public page needs no session: public_business() returns only what a customer may see.
// cache(): the metadata and the page share one database call per request.
const getBusiness = cache(async (slug: string) => {
  const { data } = await anonClient().rpc('public_business', { p_slug: slug });
  return (data as PublicBusiness | null) ?? null;
});

/** "Break 13:00–14:00." when every break is the same, else the break per day. */
function breakText(hours: PublicBusiness['hours']) {
  const withBreak = hours.filter((h) => h.break_start && h.break_end);
  if (!withBreak.length) return null;
  const label = (h: (typeof withBreak)[number]) => `${hhmm(h.break_start!)}–${hhmm(h.break_end!)}`;
  const same = withBreak.every((h) => label(h) === label(withBreak[0]));
  return same
    ? `Break ${label(withBreak[0])}${withBreak.length < hours.length ? ` (${withBreak.map((h) => WEEKDAYS[h.weekday - 1].slice(0, 3)).join(', ')})` : ''}.`
    : `Breaks: ${withBreak.map((h) => `${WEEKDAYS[h.weekday - 1].slice(0, 3)} ${label(h)}`).join(' · ')}.`;
}

export async function generateMetadata({ params }: PageProps<'/b/[slug]'>): Promise<Metadata> {
  const business = await getBusiness((await params).slug);
  return business ? { title: `Book at ${business.name}`, description: `Pick a service and a free time at ${business.name}.` } : { title: 'Booking page not found' };
}

export default function PublicBookingPage({ params }: PageProps<'/b/[slug]'>) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <Suspense fallback={<div className="card h-96 animate-pulse" />}>
        <Booking params={params} />
      </Suspense>
      <p className="mt-10 text-center text-xs text-slate-600">Booking powered by <span className="inline-block align-middle"><Logo /></span></p>
    </main>
  );
}

async function Booking({ params }: { params: Promise<{ slug: string }> }) {
  const business = await getBusiness((await params).slug);
  if (!business) notFound();

  return (
    <>
      {business.is_demo && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Demo shop.</strong> Book anything you like: no email is sent and the data resets. Use any name and an address like you@example.com.
        </p>
      )}
      <header className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">Book online</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{business.name}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {business.hours.length
            ? business.hours.map((h) => `${WEEKDAYS[h.weekday - 1].slice(0, 3)} ${hhmm(h.opens_at)}–${hhmm(h.closes_at)}`).join(' · ')
            : 'Opening hours not set yet.'}
        </p>
        {breakText(business.hours) && <p className="mt-1 text-sm text-slate-600">{breakText(business.hours)}</p>}
      </header>
      <BookingWidget business={business} />
    </>
  );
}
