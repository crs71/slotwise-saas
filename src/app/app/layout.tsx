import { Suspense } from 'react';
import { Logo } from '@/components/logo';
import { getRole, getUser } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { signOut } from '../(auth)/actions';
import { NavLinks } from './nav-links';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-5 md:flex-row md:px-6">
      <aside className="md:w-56 md:shrink-0 print:hidden">
        <div className="flex items-center justify-between md:block">
          <Logo href="/app" />
          <form action={signOut} className="md:hidden">
            <button className="text-sm font-medium text-slate-600">Sign out</button>
          </form>
        </div>
        <Suspense fallback={<div className="mt-4 h-24 rounded-xl bg-slate-100" />}>
          <ShopCard />
        </Suspense>
        <div className="mt-4">
          <Suspense fallback={<NavLinks />}>
            <Nav />
          </Suspense>
        </div>
        <form action={signOut} className="mt-6 hidden md:block">
          <button className="text-sm font-medium text-slate-600 hover:text-ink">Sign out</button>
        </form>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}

async function Nav() {
  const [role, pending] = await Promise.all([getRole(), pendingCount()]);
  return <NavLinks admin={role === 'admin'} pending={pending} />;
}

/** Upcoming requests still waiting for the owner (row level security limits it to their shop). */
async function pendingCount() {
  const user = await getUser();
  if (!user) return 0;
  const supabase = await createClient();
  const { count } = await supabase.from('bookings').select('id', { count: 'exact', head: true })
    .eq('status', 'pending').gte('starts_at', new Date().toISOString());
  return count ?? 0;
}

/** The shop name, plan and public link; nothing for owners still onboarding. */
async function ShopCard() {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: b } = await supabase.from('businesses').select('name, slug, plan, is_demo').eq('owner_id', user.id).maybeSingle();
  if (!b) return null;
  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <p className="font-semibold">{b.name}</p>
      <p className="mt-0.5 text-xs text-slate-500">{b.plan === 'pro' ? 'Pro plan' : 'Free plan'}{b.is_demo ? ' · demo' : ''}</p>
      <a href={`/b/${b.slug}`} target="_blank" className="mt-2 inline-block text-xs font-semibold text-brand-700 underline underline-offset-2">
        Open booking page ↗
      </a>
    </div>
  );
}
