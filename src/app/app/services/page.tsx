import { Suspense } from 'react';
import type { Metadata } from 'next';
import { requireBusiness } from '@/lib/dal';
import { money } from '@/lib/format';
import { toggleService } from '../actions';
import { ServiceForm } from './service-form';

export const metadata: Metadata = { title: 'Services' };

export default function ServicesPage(props: PageProps<'/app/services'>) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Services</h1>
        <p className="mt-1 text-slate-600">What customers can book, how long it takes and what it costs.</p>
      </header>
      <Suspense fallback={null}><Welcome searchParams={props.searchParams} /></Suspense>
      <section className="card">
        <h2 className="mb-4 font-semibold">Add a service</h2>
        <ServiceForm />
      </section>
      <Suspense fallback={<div className="card h-40 animate-pulse" />}>
        <ServiceList />
      </Suspense>
    </div>
  );
}

async function Welcome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { welcome } = await searchParams;
  if (welcome !== '1') return null;
  return (
    <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
      Your booking page exists. Add the services people can book, then check the opening hours in <strong>Settings</strong>.
    </p>
  );
}

async function ServiceList() {
  const { business, supabase } = await requireBusiness();
  const { data: services } = await supabase.from('services').select('*').eq('business_id', business.id).order('created_at');
  if (!services?.length) return <p className="text-sm text-slate-500">No services yet. Add the first one above.</p>;

  return (
    <section className="card p-0">
      <h2 className="px-5 pt-5 font-semibold">Your services</h2>
      <ul className="mt-3 divide-y divide-slate-100">
        {services.map((s) => (
          <li key={s.id} className="px-5 py-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${s.active ? '' : 'text-slate-400 line-through'}`}>{s.name}</p>
                <p className="text-sm text-slate-500">{s.duration_min} min · {money(s.price_cents)}{s.active ? '' : ' · hidden from the booking page'}</p>
              </div>
              <form action={toggleService}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="active" value={String(s.active)} />
                <button className="btn-ghost">{s.active ? 'Hide' : 'Show again'}</button>
              </form>
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-brand-700">Edit</summary>
              <div className="mt-3"><ServiceForm service={s} /></div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
