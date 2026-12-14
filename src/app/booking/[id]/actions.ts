'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { anonClient } from '@/lib/supabase/anon';
import { bookingError } from '@/lib/booking-errors';

export type CancelState = { error?: string; ok?: boolean };

export async function cancelBooking(_: CancelState, form: FormData): Promise<CancelState> {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return { error: 'This booking link is not valid.' };
  const { error } = await anonClient().rpc('cancel_customer_booking', { p_id: id.data });
  if (error) {
    return { error: error.message.includes('booking_started') ? 'This booking has already started, so it can no longer be cancelled here.' : 'Something went wrong. Please try again.' };
  }
  revalidatePath(`/booking/${id.data}`);
  return { ok: true };
}

export type MoveState = { error?: string; ok?: boolean };

// Move the booking to another free time. The database checks the new time
// with the same rules as a new booking; if it is refused, nothing changes.
export async function moveBooking(_: MoveState, form: FormData): Promise<MoveState> {
  const id = z.uuid().safeParse(form.get('id'));
  const start = z.iso.datetime({ offset: true }).safeParse(form.get('start'));
  if (!id.success) return { error: 'This booking link is not valid.' };
  if (!start.success) return { error: 'Please pick one of the times shown.' };
  const { error } = await anonClient().rpc('reschedule_customer_booking', { p_id: id.data, p_start: start.data });
  if (error) return { error: bookingError(error.message) };
  revalidatePath(`/booking/${id.data}`);
  return { ok: true };
}

// Free times for the "Change the time" form, read on the server so the page
// does not ship the Supabase client to the browser.
export async function freeTimes(slug: string, serviceId: string, day: string): Promise<string[] | null> {
  const ok = z.object({ slug: z.string().min(1).max(80), serviceId: z.uuid(), day: z.iso.date() }).safeParse({ slug, serviceId, day });
  if (!ok.success) return null;
  const { data, error } = await anonClient().rpc('available_slots', { p_slug: slug, p_service: serviceId, p_day: day });
  return error ? null : ((data as unknown as string[]) ?? []);
}
