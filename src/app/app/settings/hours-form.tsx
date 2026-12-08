'use client';

import { useActionState } from 'react';
import { WEEKDAYS } from '@/lib/format';
import { saveHours, type FormState } from '../actions';
import { FormFeedback } from '../form-feedback';

type Row = { weekday: number; opens_at: string; closes_at: string };

export function HoursForm({ hours }: { hours: Row[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHours, {});
  const byDay = new Map(hours.map((h) => [h.weekday, h]));

  return (
    <form action={action} className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="sr-only">Opening hours per weekday</legend>
        {WEEKDAYS.map((day, i) => {
          const weekday = i + 1;
          const h = byDay.get(weekday);
          return (
            <div key={day} className="grid grid-cols-[7.5rem_1fr_1fr] items-center gap-2 sm:grid-cols-[9rem_8rem_8rem]">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" name={`open-${weekday}`} defaultChecked={Boolean(h)} className="size-4 accent-brand-600" />
                {day}
              </label>
              <input type="time" name={`opens-${weekday}`} aria-label={`${day} opens`} defaultValue={h?.opens_at.slice(0, 5) ?? '09:00'} step={900} className="field" />
              <input type="time" name={`closes-${weekday}`} aria-label={`${day} closes`} defaultValue={h?.closes_at.slice(0, 5) ?? '17:00'} step={900} className="field" />
            </div>
          );
        })}
      </fieldset>
      <FormFeedback state={state} />
      <button type="submit" className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save opening hours'}</button>
    </form>
  );
}
