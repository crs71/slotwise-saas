import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { siteUrl } from '@/lib/site';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  openGraph: { type: 'website', siteName: 'Slotwise (concept)' },
  title: { default: 'Slotwise — online booking for small businesses', template: '%s · Slotwise' },
  description: 'Concept SaaS: a small business shares one link, customers pick a service and a free time, the owner confirms. Built with Next.js and Supabase.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <p className="bg-ink px-4 py-1.5 text-center text-xs text-slate-200">
          Concept project by Cristian Costea — Slotwise is not a real business.
        </p>
        {children}
      </body>
    </html>
  );
}
