'use server';

import { z } from 'zod';
import { anonClient } from '@/lib/supabase/anon';
import { bookingError } from '@/lib/booking-errors';

// The booking page talks to the database only through these server actions, so
// the browser does not download the Supabase client or Zod (smaller, faster page).

const booking = z.object({
  slug: z.string().min(1).max(80),
  serviceId: z.uuid(),
  start: z.iso.datetime({ offset: true }),
  name: z.string().trim().min(2, 'Please write your name (at least 2 characters).').max(80),
  email: z.email('Please write a valid email address.').max(254),
});

export type BookResult =
  | { id: string }
  | { fieldErrors: { name?: string; email?: string } }
  | { error: string; pickAgain: boolean };

export async function bookSlot(input: { slug: string; serviceId: string; start: string; name: string; email: string }): Promise<BookResult> {
  const parsed = booking.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: { name?: string; email?: string } = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === 'name' || key === 'email') fieldErrors[key] ??= issue.message;
    }
    if (fieldErrors.name || fieldErrors.email) return { fieldErrors };
    return { error: 'Something went wrong. Please try again.', pickAgain: true };
  }
  const { slug, serviceId, start, name, email } = parsed.data;
  const { data, error } = await anonClient().rpc('book_slot', { p_slug: slug, p_service: serviceId, p_start: start, p_name: name, p_email: email });
  if (error) {
    return { error: bookingError(error.message), pickAgain: error.message.includes('slot_taken') || error.message.includes('slot_in_past') };
  }
  return { id: String(data) };
}
