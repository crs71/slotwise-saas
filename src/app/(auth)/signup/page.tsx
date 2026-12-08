import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthForm } from '../auth-form';
import { signUp } from '../actions';

export const metadata: Metadata = { title: 'Create an account' };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Create an account</h1>
      <p className="mb-5 text-sm text-slate-600">Free plan: up to 20 bookings a month. No card needed.</p>
      <Suspense fallback={<div className="h-48" />}>
        <AuthForm action={signUp} submitLabel="Create account" />
      </Suspense>
      <p className="mt-5 text-center text-sm text-slate-600">
        Already have one? <Link href="/login" className="font-semibold text-brand-700">Sign in</Link>
      </p>
    </>
  );
}
