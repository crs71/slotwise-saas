import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getRole } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Admin' };

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Admin</h1>
        <p className="mt-1 text-slate-600">Every business on Slotwise and its plan. Visible only to the admin role.</p>
      </header>
      <Suspense fallback={<div className="card h-40 animate-pulse" />}>
        <Businesses />
      </Suspense>
    </div>
  );
}

async function Businesses() {
  // The database decides too: the admin read policy is what returns other owners' rows.
  if ((await getRole()) !== 'admin') notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('businesses').select('id, name, slug, plan, is_demo, created_at').order('created_at', { ascending: false });
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-slate-500">
          <tr><th className="px-5 py-3 font-medium">Business</th><th className="px-5 py-3 font-medium">Link</th><th className="px-5 py-3 font-medium">Plan</th><th className="px-5 py-3 font-medium">Since</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data?.map((b) => (
            <tr key={b.id}>
              <td className="px-5 py-3 font-medium">{b.name}{b.is_demo && <span className="ml-2 text-xs text-slate-500">demo</span>}</td>
              <td className="px-5 py-3"><a href={`/b/${b.slug}`} className="text-brand-700 underline underline-offset-2">/b/{b.slug}</a></td>
              <td className="px-5 py-3">{b.plan === 'pro' ? 'Pro' : 'Free'}</td>
              <td className="px-5 py-3 tabular-nums text-slate-500">{b.created_at.slice(0, 10)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
