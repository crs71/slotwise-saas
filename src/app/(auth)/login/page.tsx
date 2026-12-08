import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthForm } from '../auth-form';
import { signIn } from '../actions';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Sign in</h1>
      <p className="mb-5 text-sm text-slate-600">Manage your bookings and your booking page.</p>
      <Suspense fallback={<div className="h-64" />}>
        <AuthForm action={signIn} submitLabel="Sign in" showDemo />
      </Suspense>
      <p className="mt-5 text-center text-sm text-slate-600">
        New here? <Link href="/signup" className="font-semibold text-brand-700">Create an account</Link>
      </p>
    </>
  );
}
