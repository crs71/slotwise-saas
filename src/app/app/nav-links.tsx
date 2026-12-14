'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS: { href: string; label: string; short?: string }[] = [
  { href: '/app', label: 'Dashboard' },
  { href: '/app/bookings', label: 'Bookings' },
  { href: '/app/services', label: 'Services' },
  { href: '/app/settings', label: 'Settings & plan', short: 'Settings' },
];

export function NavLinks({ admin, pending = 0 }: { admin?: boolean; pending?: number }) {
  const path = usePathname();
  const links = admin ? [...LINKS, { href: '/app/admin', label: 'Admin', short: undefined }] : LINKS;
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto md:flex-col">
      {links.map((l) => {
        const active = l.href === '/app' ? path === '/app' : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined}
            className={`whitespace-nowrap rounded-lg px-2.5 py-2 text-sm md:px-3 font-medium transition ${active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'}`}>
            {l.short ? (<><span className="md:hidden">{l.short}</span><span className="hidden md:inline">{l.label}</span></>) : l.label}
            {l.href === '/app/bookings' && pending > 0 && (<>
              {' '}
              <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-amber-900">
                {pending}<span className="sr-only"> to confirm</span>
              </span>
            </>)}
          </Link>
        );
      })}
    </nav>
  );
}
