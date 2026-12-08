import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { BusinessForm } from '../business-form';
import { createBusiness } from '../actions';

export const metadata: Metadata = { title: 'Set up your shop' };

export default function OnboardingPage() {
  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold">Set up your shop</h1>
      <p className="mt-1 text-slate-600">Three details and your booking page is live. You can change all of them later.</p>
      <div className="card mt-6">
        <Suspense fallback={<div className="h-64" />}>
          <Onboarding />
        </Suspense>
      </div>
    </div>
  );
}

async function Onboarding() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.from('businesses').select('id').eq('owner_id', user.id).maybeSingle();
  if (data) redirect('/app');
  return <BusinessForm action={createBusiness} submitLabel="Create my booking page" />;
}
