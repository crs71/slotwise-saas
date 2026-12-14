import { anonClient } from '@/lib/supabase/anon';
import { icsCalendar } from '@/lib/ics';
import { siteUrl } from '@/lib/site';

type Feed = {
  name: string;
  bookings: { uid: string; starts_at: string; ends_at: string; status: string; customer_name: string; service_name: string }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The owner's private calendar feed. Calendar apps fetch it without a session,
 * so the secret token in the address is the only key; calendar_feed() returns
 * nothing for an unknown token, never includes customer emails, and gives a
 * hash as event id, not the booking id behind the customer's cancel link.
 */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/i, '');
  if (!UUID.test(token)) return new Response('Not found', { status: 404 });

  const { data, error } = await anonClient().rpc('calendar_feed', { p_token: token });
  if (error) return new Response('Could not read the calendar.', { status: 500 });
  const feed = data as Feed | null;
  if (!feed) return new Response('Not found', { status: 404 });

  const body = icsCalendar(
    feed.bookings.map((b) => ({
      uid: b.uid,
      start: new Date(b.starts_at),
      minutes: Math.round((Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60_000),
      title: `${b.status === 'pending' ? '(to confirm) ' : ''}${b.service_name} – ${b.customer_name}`,
      status: b.status === 'pending' ? 'TENTATIVE' : 'CONFIRMED',
      url: `${siteUrl()}/app/bookings`,
    })),
    { name: `${feed.name} – Slotwise` },
  );
  return new Response(body, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'cache-control': 'private, max-age=300',
      'x-robots-tag': 'noindex',
    },
  });
}
