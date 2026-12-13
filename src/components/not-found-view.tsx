import Link from 'next/link';
import { Logo } from '@/components/logo';

export function NotFoundView({ title, text }: { title: string; text: string }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <Logo />
      <p className="mt-8 text-sm font-semibold uppercase tracking-wider text-brand-600">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 text-slate-600">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary">Go to the home page</Link>
        <Link href="/b/demo-barber" className="btn-ghost">See a demo booking page</Link>
      </div>
    </main>
  );
}
