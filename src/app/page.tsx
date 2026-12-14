import Link from 'next/link';
import { Logo } from '@/components/logo';

const FEATURES = [
  { title: 'One link to share', text: 'Customers open /b/your-shop, pick a service, a day and a free time. No account, no app to install.' },
  { title: 'Double bookings are impossible', text: 'The database itself refuses two bookings that overlap — not just the screen. Two people clicking at once cannot both win.' },
  { title: 'Your week at a glance', text: 'Bookings per week, the services people ask for most and the revenue you can expect this month.' },
  { title: 'Customers manage their own visit', text: 'After booking they can add it to their calendar, and move or cancel it from a private link if plans change. You see what was moved.' },
  { title: 'Your data, in a spreadsheet', text: 'Export every booking as a CSV file that opens in Excel or Google Sheets, with times in your own time zone.' },
  { title: 'Protected from spam', text: 'One email address can hold at most three unconfirmed requests, so nobody can fill your calendar with fake bookings.' },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-3 text-sm">
          <Link href="/b/demo-barber" className="hidden font-medium text-slate-600 hover:text-ink sm:inline">Booking page demo</Link>
          <Link href="/login" className="btn-ghost">Sign in</Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-20">
        <section className="py-14 sm:py-20">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">For barbers, studios and small clinics</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Online booking that never sells the same hour twice.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-600">
            Slotwise gives a small business a public booking page, a list of requests to confirm and a simple dashboard.
            The free plan covers 20 bookings a month.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/b/demo-barber" className="btn-primary">Book at the demo shop</Link>
            <Link href="/login?demo=1" className="btn-ghost">Open the owner dashboard</Link>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map((f) => (
            <article key={f.title} className="card">
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{f.text}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-600">
        Demo SaaS built with Next.js, TypeScript, Tailwind, Supabase and Stripe (test mode)
      </footer>
    </div>
  );
}
