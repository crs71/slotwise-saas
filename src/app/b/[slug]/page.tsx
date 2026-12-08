import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';
import { Logo } from '@/components/logo';
import type { Database } from '@/lib/database.types';
import { hhmm, WEEKDAYS } from '@/lib/format';
import { BookingWidget, type PublicBusiness } from './booking-widget';

// The public page needs no session: an anonymous client is enough, and the
// public_business() function returns only what a customer may see.
function anonClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
}

async function getBusiness(slug: string) {
  const { data } = await anonClient().rpc('public_business', { p_slug: slug });
  return (data as PublicBusiness | null) ?? null;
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
      <p className="mt-10 text-center text-xs text-slate-500">Booking powered by <span className="inline-block align-middle"><Logo /></span></p>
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
      </header>
      <BookingWidget business={business} />
    </>
  );
}
