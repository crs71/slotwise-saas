'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { billingEnabled, stripe } from '@/lib/billing';
import { requireBusiness, requireUser } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { bookingError } from '@/lib/booking-errors';
import { quarterHour } from '@/lib/hours';
import { zonedTimeToUtc } from '@/lib/tz';

// Every action validates its input with Zod, then writes as the signed-in user.
// Row level security in the database is the last word on what may be changed.

export type FormState = { error?: string; ok?: string };

const slug = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, 'Use 3–40 lowercase letters, digits or dashes (not at the start or end).');
const businessFields = z.object({
  name: z.string().trim().min(2, 'The name needs at least 2 characters.').max(80),
  slug,
  timezone: z.enum(['Europe/Bucharest', 'Europe/London', 'Europe/Berlin', 'Europe/Madrid', 'America/New_York']),
});

function dbError(message: string) {
  if (message.includes('businesses_slug_key')) return 'That link is taken. Try another one.';
  if (message.includes('row-level security') || message.includes('permission denied')) return 'You are not allowed to change that.';
  return 'Could not save. Please try again.';
}

export async function createBusiness(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = businessFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: business, error } = await supabase.from('businesses')
    .insert({ owner_id: user.id, ...parsed.data }).select('id').single();
  if (error) return { error: dbError(error.message) };

  // A sensible first week: Monday to Friday, 9:00–17:00. Editable in Settings.
  await supabase.from('working_hours').insert([1, 2, 3, 4, 5].map((weekday) => ({ business_id: business.id, weekday, opens_at: '09:00', closes_at: '17:00' })));
  redirect('/app/services?welcome=1');
}

export async function updateBusiness(_: FormState, form: FormData): Promise<FormState> {
  const { business, supabase } = await requireBusiness();
  const parsed = businessFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (business.is_demo && parsed.data.slug !== business.slug) return { error: 'The demo shop keeps its link, so the public demo keeps working.' };
  const { error } = await supabase.from('businesses').update(parsed.data).eq('id', business.id);
  if (error) return { error: dbError(error.message) };
  revalidatePath('/app', 'layout');
  return { ok: 'Saved.' };
}

export async function saveHours(_: FormState, form: FormData): Promise<FormState> {
  const { business, supabase } = await requireBusiness();
  const rows: { business_id: string; weekday: number; opens_at: string; closes_at: string; break_start: string | null; break_end: string | null }[] = [];
  // One optional daily break, kept on every open day that it fits in.
  let brk: { start: string; end: string } | null = null;
  if (form.get('break-on') === 'on') {
    const start = quarterHour.safeParse(form.get('break-start'));
    const end = quarterHour.safeParse(form.get('break-end'));
    if (!start.success || !end.success) return { error: 'Use times in 15-minute steps for the break, for example 13:00 or 13:15.' };
    if (end.data <= start.data) return { error: 'The break must end after it starts.' };
    brk = { start: start.data, end: end.data };
  }
  for (let weekday = 1; weekday <= 7; weekday++) {
    if (form.get(`open-${weekday}`) !== 'on') continue;
    const opens = quarterHour.safeParse(form.get(`opens-${weekday}`));
    const closes = quarterHour.safeParse(form.get(`closes-${weekday}`));
    if (!opens.success || !closes.success) return { error: 'Use times in 15-minute steps, for example 09:00 or 09:15.' };
    if (closes.data <= opens.data) return { error: 'Closing time must be after opening time.' };
    const fits = brk && brk.start >= opens.data && brk.end <= closes.data;
    rows.push({ business_id: business.id, weekday, opens_at: opens.data, closes_at: closes.data, break_start: fits ? brk!.start : null, break_end: fits ? brk!.end : null });
  }
  if (brk && rows.length && !rows.some((r) => r.break_start)) return { error: 'The break must be inside the opening hours of at least one open day.' };
  // Save the open days first, then remove the closed ones: if a step fails,
  // the shop keeps its old hours instead of ending up with none.
  if (rows.length) {
    const { error } = await supabase.from('working_hours').upsert(rows, { onConflict: 'business_id,weekday' });
    if (error) return { error: dbError(error.message) };
  }
  const open = rows.map((r) => r.weekday);
  let closed = supabase.from('working_hours').delete().eq('business_id', business.id);
  if (open.length) closed = closed.not('weekday', 'in', `(${open.join(',')})`);
  const { error: delError } = await closed;
  if (delError) return { error: dbError(delError.message) };
  revalidatePath('/app/settings');
  return { ok: 'Opening hours saved.' };
}

const serviceFields = z.object({
  name: z.string().trim().min(2, 'The name needs at least 2 characters.').max(80),
  duration_min: z.coerce.number().int().min(5, 'At least 5 minutes.').max(480, 'At most 8 hours.'),
  price: z.coerce.number().min(0, 'The price cannot be negative.').max(10000),
});

export async function saveService(_: FormState, form: FormData): Promise<FormState> {
  const { business, supabase } = await requireBusiness();
  const parsed = serviceFields.safeParse({ name: form.get('name'), duration_min: form.get('duration_min'), price: form.get('price') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const row = { name: parsed.data.name, duration_min: parsed.data.duration_min, price_cents: Math.round(parsed.data.price * 100) };
  const id = form.get('id');
  const { error } = typeof id === 'string' && id
    ? await supabase.from('services').update(row).eq('id', id).eq('business_id', business.id)
    : await supabase.from('services').insert({ ...row, business_id: business.id });
  if (error) return { error: dbError(error.message) };
  revalidatePath('/app/services');
  return { ok: id ? 'Service updated.' : 'Service added.' };
}

export async function toggleService(form: FormData) {
  const { business, supabase } = await requireBusiness();
  const id = z.uuid().parse(form.get('id'));
  const active = form.get('active') === 'true';
  await supabase.from('services').update({ active: !active }).eq('id', id).eq('business_id', business.id);
  revalidatePath('/app/services');
}

export async function setBookingStatus(form: FormData) {
  const { business, supabase } = await requireBusiness();
  const id = z.uuid().parse(form.get('id'));
  const status = z.enum(['confirmed', 'cancelled']).parse(form.get('status'));
  // A cancelled booking stays cancelled: the customer may have cancelled it
  // while this page was open, and its time may already belong to someone else.
  await supabase.from('bookings').update({ status }).eq('id', id).eq('business_id', business.id).neq('status', 'cancelled');
  revalidatePath('/app', 'layout');
}

export async function resetDemo() {
  const { business } = await requireBusiness();
  // The reset recreates the demo shop, so a test subscription it had would be
  // orphaned in Stripe. Cancel it first (test mode, no real money).
  if (business.is_demo && business.stripe_subscription_id && billingEnabled()) {
    await (await stripe()).subscriptions.cancel(business.stripe_subscription_id).catch(() => undefined);
  }
  const supabase = await createClient();
  await supabase.rpc('reset_demo_data');
  revalidatePath('/app', 'layout');
  redirect('/app?reset=1');
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date.');
const dayOffFields = z.object({
  starts_on: isoDate,
  ends_on: z.union([isoDate, z.literal('')]).optional(),
  note: z.string().trim().max(80, 'Keep the note under 80 characters.').optional(),
});

export async function addDayOff(_: FormState, form: FormData): Promise<FormState> {
  const { business, supabase } = await requireBusiness();
  const parsed = dayOffFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const starts_on = parsed.data.starts_on;
  const ends_on = parsed.data.ends_on || starts_on;
  if (ends_on < starts_on) return { error: 'The last day cannot be before the first one.' };
  const { error } = await supabase.from('days_off').insert({ business_id: business.id, starts_on, ends_on, note: parsed.data.note || null });
  if (error) return { error: error.message.includes('check') ? 'A closure can last at most a year.' : dbError(error.message) };
  revalidatePath('/app/settings');
  return { ok: 'Day off saved. Customers cannot book on it.' };
}

export async function removeDayOff(form: FormData) {
  const { business, supabase } = await requireBusiness();
  const id = z.uuid().parse(form.get('id'));
  await supabase.from('days_off').delete().eq('id', id).eq('business_id', business.id);
  revalidatePath('/app/settings');
}

export async function resetCalendarLink(): Promise<FormState> {
  const { supabase } = await requireBusiness();
  const { error } = await supabase.rpc('reset_calendar_token');
  if (error) return { error: dbError(error.message) };
  revalidatePath('/app/settings');
  return { ok: 'New link made. The old one no longer works: subscribe again with this one.' };
}

const ownerBookingFields = z.object({
  service: z.uuid('Pick a service.'),
  day: z.iso.date('Pick a day.'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Pick a time.'),
  name: z.string().trim().min(2, 'Write the customer’s name (at least 2 characters).').max(80),
  email: z.union([z.literal(''), z.email('That email address does not look right.').max(254)]),
});

// A booking the owner takes by phone or at the counter: confirmed at once.
export async function addOwnerBooking(_: FormState, form: FormData): Promise<FormState> {
  const { business, supabase } = await requireBusiness();
  const parsed = ownerBookingFields.safeParse({ ...Object.fromEntries(form), email: form.get('email') ?? '' });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { service, day, time, name, email } = parsed.data;
  const start = zonedTimeToUtc(day, time, business.timezone);
  const { error } = await supabase.rpc('owner_add_booking', { p_service: service, p_start: start.toISOString(), p_name: name, p_email: email || null });
  if (error) return { error: error.message.includes('slot_in_past') ? 'That time has already passed.' : bookingError(error.message) };
  revalidatePath('/app', 'layout');
  return { ok: `Booking added for ${name}, confirmed.` };
}

const moveFields = z.object({
  id: z.uuid(),
  day: z.iso.date('Pick a day.'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Pick a time.'),
});

// The owner moves a booking (the customer phoned): any time they choose, never on top of another booking.
export async function moveOwnerBooking(_: FormState, form: FormData): Promise<FormState> {
  const { business, supabase } = await requireBusiness();
  const parsed = moveFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const start = zonedTimeToUtc(parsed.data.day, parsed.data.time, business.timezone);
  const { error } = await supabase.rpc('owner_move_booking', { p_id: parsed.data.id, p_start: start.toISOString() });
  if (error) return { error: error.message.includes('slot_in_past') ? 'That time has already passed.' : bookingError(error.message) };
  revalidatePath('/app', 'layout');
  return { ok: 'Moved.' };
}

const noteFields = z.object({ id: z.uuid(), note: z.string().trim().max(500, 'Keep the note under 500 characters.') });

// A private note on a booking: only the owner sees it (not the customer, not the calendar feed).
export async function saveBookingNote(_: FormState, form: FormData): Promise<FormState> {
  const { business, supabase } = await requireBusiness();
  // Browsers send line breaks as CRLF; count them as one character, like the textarea does.
  const parsed = noteFields.safeParse({ id: form.get('id'), note: String(form.get('note') ?? '').replace(/\r\n/g, '\n') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase.from('bookings')
    .update({ note: parsed.data.note || null })
    .eq('id', parsed.data.id).eq('business_id', business.id);
  if (error) return { error: 'Could not save the note. Please try again.' };
  revalidatePath('/app/bookings');
  return { ok: parsed.data.note ? 'Note saved.' : 'Note removed.' };
}
