'use client';

import { useActionState, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import type { AuthState } from './actions';

type Props = {
  action: (state: AuthState, form: FormData) => Promise<AuthState>;
  submitLabel: string;
  showDemo?: boolean;
};

export const DEMO_EMAIL = 'demo@slotwise.test';
export const DEMO_PASSWORD = 'slotwise-demo';

export function AuthForm({ action, submitLabel, showDemo }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const params = useSearchParams();
  const demo = showDemo && params.get('demo') === '1';
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  function fillDemo() {
    if (emailRef.current) emailRef.current.value = DEMO_EMAIL;
    if (passRef.current) passRef.current.value = DEMO_PASSWORD;
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input ref={emailRef} id="email" name="email" type="email" autoComplete="email" required className="field"
          defaultValue={state.email ?? (demo ? DEMO_EMAIL : '')} />
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input ref={passRef} id="password" name="password" type="password" minLength={8} required className="field"
          autoComplete={submitLabel === 'Create account' ? 'new-password' : 'current-password'} defaultValue={demo ? DEMO_PASSWORD : ''} />
      </div>
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{state.message}</p>}
      <button type="submit" className="btn-primary w-full" disabled={pending} aria-busy={pending}>
        {pending ? 'Please wait…' : submitLabel}
      </button>
      {showDemo && (
        <div className="rounded-lg border border-dashed border-brand-500/40 bg-brand-50 p-3 text-sm text-slate-700">
          <p><strong>Demo account:</strong> {DEMO_EMAIL} / {DEMO_PASSWORD}</p>
          <button type="button" onClick={fillDemo} className="mt-2 font-semibold text-brand-700 underline underline-offset-2">Fill in the demo account</button>
        </div>
      )}
    </form>
  );
}
