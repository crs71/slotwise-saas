'use client';

import { useActionState } from 'react';
import { addOwnerBooking, type FormState } from '../actions';
import { FormFeedback } from '../form-feedback';

type Service = { id: string; name: string; duration_min: number };

/** For customers who phone or walk in: the owner writes the booking in, confirmed at once. */
export function AddBooking({ services, today, timezone }: { services: Service[]; today: string; timezone: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addOwnerBooking, {});
  return (
    <details className="card" open={Boolean(state.error)}>
      <summary className="cursor-pointer font-semibold text-brand-600">Add a booking (phone or walk-in)</summary>
      {services.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">Add a service first, on the Services page.</p>
      ) : (
        <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-medium">Service
            <select name="service" required className="field mt-1 w-full min-w-0">
              {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.duration_min} min)</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Day
            <input type="date" name="day" min={today} defaultValue={today} required className="field mt-1 w-full min-w-0" />
          </label>
          <label className="text-sm font-medium">Time <span className="font-normal text-slate-600">({timezone})</span>
            <input type="time" name="time" step={300} required className="field mt-1 w-full min-w-0" />
          </label>
          <label className="text-sm font-medium">Customer name
            <input type="text" name="name" autoComplete="off" required maxLength={80} className="field mt-1 w-full min-w-0" />
          </label>
          <label className="text-sm font-medium">Email <span className="font-normal text-slate-600">(optional)</span>
            <input type="email" name="email" autoComplete="off" maxLength={254} className="field mt-1 w-full min-w-0" />
          </label>
          <div className="flex items-end">
            <button className="btn-primary w-full sm:w-auto" disabled={pending}>{pending ? 'Adding…' : 'Add booking'}</button>
          </div>
          <p className="text-sm text-slate-600 sm:col-span-2 lg:col-span-3">
            It is confirmed at once. You can book outside your opening hours; two bookings can still never overlap.
          </p>
          <div className="sm:col-span-2 lg:col-span-3"><FormFeedback state={state} /></div>
        </form>
      )}
    </details>
  );
}
