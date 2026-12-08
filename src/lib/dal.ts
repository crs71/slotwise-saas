import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

/**
 * Data access layer: the only place that reads the session. Pages call these
 * helpers instead of talking to Supabase auth directly. `cache` makes a request
 * read the user once, however many components ask for it.
 */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect('/login');
  return user;
}

/** The signed-in owner's business; sends owners without one to onboarding. */
export const requireBusiness = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: business } = await supabase.from('businesses').select('*').eq('owner_id', user.id).maybeSingle();
  if (!business) redirect('/app/onboarding');
  return { user, business, supabase };
});

export const getRole = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  return data?.role ?? 'owner';
});

export const FREE_MONTHLY_LIMIT = 20;
