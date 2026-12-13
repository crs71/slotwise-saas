'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { anonClient } from '@/lib/supabase/anon';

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
