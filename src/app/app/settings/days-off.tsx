'use client';

import { useActionState } from 'react';
import { addDayOff, removeDayOff, type FormState } from '../actions';
import { FormFeedback } from '../form-feedback';

type DayOff = { id: string; starts_on: string; ends_on: string; note: string | null };

const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export function DaysOff({ daysOff, today }: { daysOff: DayOff[]; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addDayOff, {});
  return (
    <div className="space-y-4">
      {daysOff.length === 0 ? (
        <p className="text-sm text-slate-600">No days off planned.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {daysOff.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span>
                <strong className="font-medium">{d.starts_on === d.ends_on ? fmt(d.starts_on) : `${fmt(d.starts_on)} – ${fmt(d.ends_on)}`}</strong>
                {d.note && <span className="text-slate-600"> · {d.note}</span>}
              </span>
              <form action={removeDayOff}>
                <input type="hidden" name="id" value={d.id} />
                <button className="text-sm font-medium text-slate-600 hover:text-ink" aria-label={`Remove day off from ${d.starts_on}`}>Remove</button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={action} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:items-end">
        <label className="text-sm font-medium">First day
          <input type="date" name="starts_on" min={today} required className="field mt-1 w-full min-w-0" />
        </label>
        <label className="text-sm font-medium">Last day <span className="font-normal text-slate-600">(optional)</span>
          <input type="date" name="ends_on" min={today} className="field mt-1 w-full min-w-0" />
        </label>
        <label className="text-sm font-medium">Note <span className="font-normal text-slate-600">(only you see it)</span>
          <input type="text" name="note" maxLength={80} placeholder="e.g. Christmas" className="field mt-1 w-full min-w-0" />
        </label>
        <button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Add day off'}</button>
      </form>
      <FormFeedback state={state} />
    </div>
  );
}
