import { requireBusiness } from '@/lib/dal';
import { csv, localStamp } from '@/lib/csv';
import { minutesBetween } from '@/lib/format';

/** All bookings of the signed-in owner's shop as a CSV file. Row level security limits the query to that shop. */
export async function GET() {
  const { business, supabase } = await requireBusiness();
  const { data, error } = await supabase
    .from('bookings')
    .select('starts_at, ends_at, status, moved_at, note, added_by_owner, customer_name, customer_email, price_cents, services(name)')
    .eq('business_id', business.id)
    .order('starts_at', { ascending: false })
    .limit(5000);
  if (error) return new Response('Could not read the bookings.', { status: 500 });

  const rows = data.map((b) => {
    const svc = b.services as unknown as { name: string } | null;
    return [localStamp(b.starts_at, business.timezone), b.status, b.customer_name, b.customer_email, svc?.name, minutesBetween(b.starts_at, b.ends_at), (b.price_cents / 100).toFixed(2), b.moved_at ? localStamp(b.moved_at, business.timezone) : '', b.added_by_owner ? 'yes' : '', b.note];
  });
  const body = csv([[`Date and time (${business.timezone})`, 'Status', 'Customer', 'Email', 'Service', 'Minutes', 'Price (EUR)', `Moved by customer on (${business.timezone})`, 'Added by you', 'Note'], ...rows]);
  return new Response(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${business.slug}-bookings.csv"`,
      'cache-control': 'private, no-store',
    },
  });
}
