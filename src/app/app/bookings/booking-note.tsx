'use client';

import { useActionState } from 'react';
import { saveBookingNote, type FormState } from '../actions';
import { FormFeedback } from '../form-feedback';

/** A private note the owner keeps on a booking. The customer never sees it. */
export function BookingNote({ id, who, note }: { id: string; who: string; note: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBookingNote, {});
  return (
    <details className="w-full text-sm" open={Boolean(state.error)}>
      <summary className="cursor-pointer font-medium text-brand-700">
        {note ? 'Edit note' : 'Add a note'}<span className="sr-only"> for the booking of {who}</span>
      </summary>
      <form action={action} className="mt-2 space-y-2">
        <input type="hidden" name="id" value={id} />
        <label className="block font-medium">Private note
          <textarea name="note" defaultValue={note ?? ''} maxLength={500} rows={2} className="field mt-1 block w-full" />
        </label>
        <p className="text-xs text-slate-500">Only you see it. Leave it empty to remove the note.</p>
        <button className="btn-ghost px-3 py-2" disabled={pending}>{pending ? 'Saving…' : 'Save note'}</button>
        <FormFeedback state={state} />
      </form>
    </details>
  );
}
