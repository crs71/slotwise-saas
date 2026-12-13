import 'server-only';
import { io } from 'next/cache';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '@/lib/database.types';

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * It acts as the signed-in user (or as anon), so row level security decides
 * what it can read and write. There is no service-role key in this app.
 */
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase checks token expiry with the clock. io() tells Next.js this work
  // belongs to the request, not to a prerendered (instant navigation) shell.
  await io();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component: cookies are read-only there.
            // The proxy refreshes the session cookie on the next request.
          }
        },
      },
    },
  );
}
