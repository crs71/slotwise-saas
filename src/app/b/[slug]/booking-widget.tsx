'use client';

import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/browser';
import { bookingError } from '@/lib/booking-errors';
import { icsFile } from '@/lib/ics';
import { dateTime, dayLabel, money, time, todayIn } from '@/lib/format';

export type PublicBusiness = {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  is_demo: boolean;
  hours: { weekday: number; opens_at: string; closes_at: string; break_start?: string | null; break_end?: string | null }[];
  services: { id: string; name: string; duration_min: number; price_cents: number }[];
  /** Upcoming closures set by the owner (dates in the shop's calendar). */
  days_off?: { from: string; to: string }[];
};

const customer = z.object({
  name: z.string().trim().min(2, 'Please write your name (at least 2 characters).').max(80),
  email: z.email('Please write a valid email address.').max(254),
});

/** ISO weekday (1 = Monday) of a YYYY-MM-DD date. */
function isoWeekday(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1;
}

export function BookingWidget({ business }: { business: PublicBusiness }) {
  const supabase = useMemo(() => createClient(), []);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slotResult, setSlotResult] = useState<{ key: string; slots: string[] | null } | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ name: string; email: string; start: string; id: string } | null>(null);
  const [refresh, setRefresh] = useState(0);

  const service = business.services.find((s) => s.id === serviceId) ?? null;
  const openDays = new Set(business.hours.map((h) => h.weekday));
  const isOpen = (d: string) => openDays.has(isoWeekday(d)) && !(business.days_off ?? []).some((o) => d >= o.from && d <= o.to);
  const days = Array.from({ length: 14 }, (_, i) => todayIn(business.timezone, i));

  // Free times are fetched per (service, day); the key tells a fresh answer from a stale one.
  const slotKey = serviceId && day ? `${serviceId}|${day}|${refresh}` : null;
  const loadingSlots = slotKey !== null && slotResult?.key !== slotKey;
  const slots = !loadingSlots ? (slotResult?.slots ?? null) : null;

  useEffect(() => {
    if (!slotKey || !serviceId || !day) return;
    let cancelled = false;
    supabase.rpc('available_slots', { p_slug: business.slug, p_service: serviceId, p_day: day }).then(({ data, error: e }) => {
      if (cancelled) return;
      if (e) setError('Could not load the free times. Please try again.');
      setSlotResult({ key: slotKey, slots: e ? [] : ((data as unknown as string[]) ?? []) });
    });
    return () => { cancelled = true; };
  }, [supabase, business.slug, serviceId, day, slotKey]);

  async function submit(form: FormData) {
    setError(null);
    const parsed = customer.safeParse({ name: form.get('name'), email: form.get('email') });
    if (!parsed.success) {
      const errs: { name?: string; email?: string } = {};
      for (const issue of parsed.error.issues) errs[issue.path[0] as 'name' | 'email'] ??= issue.message;
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    if (!service || !slot) return;
    setSubmitting(true);
    const { data: bookingId, error: e } = await supabase.rpc('book_slot', {
      p_slug: business.slug, p_service: service.id, p_start: slot, p_name: parsed.data.name, p_email: parsed.data.email,
    });
    setSubmitting(false);
    if (e) {
      setError(bookingError(e.message));
      if (e.message.includes('slot_taken') || e.message.includes('slot_in_past')) { setSlot(null); setRefresh((n) => n + 1); }
      return;
    }
    setDone({ ...parsed.data, start: slot, id: String(bookingId ?? slot) });
  }

  if (done && service) {
    return (
      <section className="card" aria-live="polite">
        <p className="text-sm font-semibold text-emerald-700">Request sent</p>
        <h2 className="mt-1 text-2xl font-semibold">See you {dateTime(done.start, business.timezone)}</h2>
        <p className="mt-2 text-slate-600">{business.name} will confirm your booking. Below is the email you would receive.</p>
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="text-xs uppercase tracking-wider text-slate-500">Email preview{business.is_demo ? ' · demo, not sent' : ''}</p>
          <p className="mt-2"><strong>To:</strong> {done.email}</p>
          <p><strong>Subject:</strong> Your booking at {business.name}</p>
          <p className="mt-3">Hi {done.name},</p>
          <p className="mt-2">we received your request for <strong>{service.name}</strong> ({service.duration_min} min, {money(service.price_cents)}) on <strong>{dateTime(done.start, business.timezone)}</strong>. You will get a second email when the shop confirms it.</p>
          <p className="mt-2">Need to change plans? <a className="font-medium text-brand-600 underline" href={`/booking/${done.id}`}>See or cancel your booking</a>.</p>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <a
            className="btn-primary"
            download={`${business.slug}-booking.ics`}
            href={`data:text/calendar;charset=utf-8,${encodeURIComponent(icsFile({
              uid: done.id,
              start: new Date(done.start),
              minutes: service.duration_min,
              title: `${service.name} at ${business.name}`,
              description: `Requested via Slotwise. ${business.name} will confirm it.`,
            }))}`}
          >
            Add to calendar
          </a>
          <button type="button" className="btn-ghost" onClick={() => { setDone(null); setSlot(null); setRefresh((n) => n + 1); }}>Book another time</button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="card" aria-labelledby="step-service">
        <h2 id="step-service" className="font-semibold"><span className="text-brand-600">1.</span> Choose a service</h2>
        {business.services.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">This shop has not added any services yet.</p>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-labelledby="step-service">
            {business.services.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={s.id === serviceId}
                onClick={() => { setServiceId(s.id); setSlot(null); setError(null); }}
                className={`rounded-xl border p-3 text-left transition ${s.id === serviceId ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                <span className="block font-medium">{s.name}</span>
                <span className="text-sm text-slate-500">{s.duration_min} min · {money(s.price_cents)}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {service && (
        <section className="card" aria-labelledby="step-day">
          <h2 id="step-day" className="font-semibold"><span className="text-brand-600">2.</span> Pick a day</h2>
          <div className="relative mt-3 flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-labelledby="step-day">
            {days.map((d) => {
              const open = isOpen(d);
              return (
                <button key={d} type="button" role="radio" aria-checked={d === day} disabled={!open}
                  onClick={() => { setDay(d); setSlot(null); setError(null); }}
                  className={`relative shrink-0 rounded-xl border px-3 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${d === day ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                  {dayLabel(d)}
                  {!open && <span className="sr-only"> (closed)</span>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {service && day && (
        <section className="card" aria-labelledby="step-time" aria-busy={loadingSlots}>
          <h2 id="step-time" className="font-semibold"><span className="text-brand-600">3.</span> Pick a time <span className="font-normal text-slate-500">({business.timezone.replace('_', ' ')})</span></h2>
          {loadingSlots && <p className="mt-3 text-sm text-slate-500">Looking for free times…</p>}
          {slots && slots.length === 0 && <p className="mt-3 text-sm text-slate-500">No free times left on this day. Try another one.</p>}
          {slots && slots.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6" role="radiogroup" aria-labelledby="step-time">
              {slots.map((s) => (
                <button key={s} type="button" role="radio" aria-checked={s === slot} onClick={() => { setSlot(s); setError(null); }}
                  className={`rounded-lg border py-2 text-sm tabular-nums transition ${s === slot ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                  {time(s, business.timezone)}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {service && slot && (
        <section className="card" aria-labelledby="step-details">
          <h2 id="step-details" className="font-semibold"><span className="text-brand-600">4.</span> Your details</h2>
          <p className="mt-1 text-sm text-slate-600">{service.name} · {dateTime(slot, business.timezone)} · {money(service.price_cents)}, paid at the shop</p>
          <form action={submit} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
            <div>
              <label htmlFor="name" className="label">Name</label>
              <input id="name" name="name" autoComplete="name" required className="field" aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'name-err' : undefined} />
              {fieldErrors.name && <p id="name-err" className="mt-1 text-sm text-red-700">{fieldErrors.name}</p>}
            </div>
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" required className="field" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'email-err' : undefined} />
              {fieldErrors.email && <p id="email-err" className="mt-1 text-sm text-red-700">{fieldErrors.email}</p>}
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting} aria-busy={submitting}>
                {submitting ? 'Booking…' : 'Request this time'}
              </button>
            </div>
          </form>
        </section>
      )}

      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
