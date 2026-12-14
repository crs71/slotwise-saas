import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { z } from 'zod';
import { Logo } from '@/components/logo';
import { anonClient } from '@/lib/supabase/anon';
import { dateTime, money } from '@/lib/format';
import { CancelForm } from './cancel-form';
import { MoveForm } from './move-form';

// A private link: keep it out of search engines.
export const metadata: Metadata = { title: 'Your booking', robots: { index: false, follow: false } };

const STATUS: Record<string, string> = { pending: 'Waiting for the shop to confirm', confirmed: 'Confirmed', cancelled: 'Cancelled' };

export default function CustomerBookingPage({ params }: PageProps<'/booking/[id]'>) {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:py-12">
      <Suspense fallback={<div className="card h-64 animate-pulse" />}>
        <Booking params={params} />
      </Suspense>
      <p className="mt-10 text-center text-xs text-slate-600">Booking powered by <span className="inline-block align-middle"><Logo /></span></p>
    </main>
  );
}

async function Booking({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { data } = await anonClient().rpc('customer_booking', { p_id: id.data });
  const b = data?.[0];
  if (!b) notFound();
  const past = new Date(b.starts_at) <= new Date();

  return (
    <section className="card">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">Your booking</p>
      <h1 className="mt-1 text-2xl font-semibold">{b.service_name} at {b.business_name}</h1>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-600">When</dt><dd className="font-medium">{dateTime(b.starts_at, b.timezone)}</dd>
        <dt className="text-slate-600">Length</dt><dd>{b.duration_min} min</dd>
        <dt className="text-slate-600">Price</dt><dd>{money(b.price_cents)}</dd>
        <dt className="text-slate-600">Status</dt><dd>{STATUS[b.status] ?? b.status}</dd>
      </dl>
      {b.status === 'cancelled' ? (
        <p className="mt-5 font-medium text-slate-700" role="status">This booking is cancelled. The time is free again for other customers.</p>
      ) : (
        !past && (
          <>
            <MoveForm id={id.data} slug={b.business_slug} serviceId={b.service_id} timezone={b.timezone} />
            <CancelForm id={id.data} />
          </>
        )
      )}
      <Link href={`/b/${b.business_slug}`} prefetch={false} className="mt-6 inline-block text-sm font-medium text-brand-600 hover:underline">Book another time at {b.business_name}</Link>
    </section>
  );
}
