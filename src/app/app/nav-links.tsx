'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/app', label: 'Dashboard' },
  { href: '/app/bookings', label: 'Bookings' },
  { href: '/app/services', label: 'Services' },
  { href: '/app/settings', label: 'Settings & plan' },
] as const;

export function NavLinks({ admin }: { admin?: boolean }) {
  const path = usePathname();
  const links = admin ? [...LINKS, { href: '/app/admin', label: 'Admin' }] : LINKS;
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto md:flex-col">
      {links.map((l) => {
        const active = l.href === '/app' ? path === '/app' : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'}`}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
