import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Runs before every page request: keeps the Supabase session cookie fresh and
 * sends signed-out visitors away from /app. This is only an optimistic check;
 * the real protection is row level security in the database.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const path = request.nextUrl.pathname;

  // Unknown public booking page: answer 404 before the page starts streaming
  // (a streamed page has already sent its 200 by the time it finds out).
  const booking = path.match(/^\/b\/([^/]+)\/?$/);
  if (booking) {
    const { data: exists } = await supabase.rpc('business_slug_exists', { p_slug: decoded(booking[1]) });
    if (exists === false) {
      return NextResponse.rewrite(new URL('/booking-not-found', request.url), { status: 404 });
    }
    return response;
  }

  // A customer's private booking link: same reason, same answer.
  const own = path.match(/^\/booking\/([^/]+)\/?$/);
  if (own) {
    const id = own[1];
    const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const { data: rows } = valid ? await supabase.rpc('customer_booking', { p_id: id }) : { data: [] };
    if (!rows?.length) return NextResponse.rewrite(new URL('/booking-not-found', request.url), { status: 404 });
    return response;
  }

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  if (!signedIn && path.startsWith('/app')) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return redirectTo(url, response);
  }
  if (signedIn && (path === '/login' || path === '/signup')) {
    const url = request.nextUrl.clone();
    url.pathname = '/app';
    url.search = '';
    return redirectTo(url, response);
  }
  return response;
}

/** Decodes a path segment; a malformed one (such as %zz) stays as it is and matches no shop. */
function decoded(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** A redirect that keeps the session cookies Supabase may have just refreshed. */
function redirectTo(url: URL, response: NextResponse) {
  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ['/app/:path*', '/login', '/signup', '/auth/:path*', '/b/:slug', '/booking/:id'],
};
