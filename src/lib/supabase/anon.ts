import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';

/** A client without a session, for public pages: it can call only the functions granted to anon. */
export function anonClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
}
