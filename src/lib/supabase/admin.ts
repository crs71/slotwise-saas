import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import { billingEnv } from '@/lib/billing';

/**
 * Supabase client with the secret key. It bypasses row level security, so it is
 * used in exactly one place: the Stripe webhook, after the signature has been
 * verified. It is never imported by a page or a client component.
 */
export function createAdminClient() {
  const env = billingEnv();
  if (!env) throw new Error('Billing is not configured');
  return createSupabaseClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
