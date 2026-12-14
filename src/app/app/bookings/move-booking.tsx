'use client';

import { useActionState } from 'react';
import { moveOwnerBooking, type FormState } from '../actions';
import { FormFeedback } from '../form-feedback';

/** The customer phoned to change the time: the owner moves the booking. */
export function MoveBooking({ id, who, day, time, today }: { id: string; who: string; day: string; time: string; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(moveOwnerBooking, {});
  return (
    <details className="w-full text-sm" open={Boolean(state.error)}>
      <summary className="cursor-pointer font-medium text-brand-700">Move<span className="sr-only"> the booking of {who}</span></summary>
      <form action={action} className="mt-2 flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={id} />
        <label className="font-medium">New day
          <input type="date" name="day" min={today} defaultValue={day} required className="field mt-1 block" />
        </label>
        <label className="font-medium">New time
          <input type="time" name="time" step={300} defaultValue={time} required className="field mt-1 block" />
        </label>
        <button className="btn-ghost px-3 py-2" disabled={pending}>{pending ? 'Moving…' : 'Save the new time'}</button>
        <div className="w-full"><FormFeedback state={state} /></div>
      </form>
    </details>
  );
}
