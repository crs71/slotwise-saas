'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export type AuthState = { error?: string; message?: string; email?: string };

const credentials = z.object({
  email: z.email('Enter a valid email address.').max(254),
  password: z.string().min(8, 'The password needs at least 8 characters.').max(72),
});

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse({ email: form.get('email'), password: form.get('password') });
  const email = String(form.get('email') ?? '');
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: error.message === 'Email not confirmed' ? 'Confirm your email first: check your inbox for the link.' : 'Wrong email or password.', email };
  }
  redirect('/app');
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse({ email: form.get('email'), password: form.get('password') });
  const email = String(form.get('email') ?? '');
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const h = await headers();
  // SITE_URL, when set, wins over request headers (which a client could forge).
  const origin = process.env.SITE_URL?.replace(/\/$/, '') ?? h.get('origin') ?? `https://${h.get('host')}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ ...parsed.data, options: { emailRedirectTo: `${origin}/auth/confirm` } });
  if (error) return { error: error.message, email };
  if (data.session) redirect('/app/onboarding');
  return { message: 'Check your inbox: we sent you a link to confirm the address.', email };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
