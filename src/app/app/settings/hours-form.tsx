'use client';

import { useActionState } from 'react';
import { WEEKDAYS } from '@/lib/format';
import { saveHours, type FormState } from '../actions';
import { FormFeedback } from '../form-feedback';

type Row = { weekday: number; opens_at: string; closes_at: string; break_start: string | null; break_end: string | null };

export function HoursForm({ hours }: { hours: Row[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHours, {});
  const byDay = new Map(hours.map((h) => [h.weekday, h]));
  const withBreak = hours.find((h) => h.break_start && h.break_end);

  return (
    <form action={action} className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="sr-only">Opening hours per weekday</legend>
        {WEEKDAYS.map((day, i) => {
          const weekday = i + 1;
          const h = byDay.get(weekday);
          return (
            <div key={day} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[4.75rem_minmax(0,1fr)_minmax(0,1fr)]">
              <label className="relative col-span-2 flex items-center gap-2 text-sm font-medium sm:col-span-1">
                <input type="checkbox" name={`open-${weekday}`} defaultChecked={Boolean(h)} className="size-4 accent-brand-600" />
                <span aria-hidden="true">{day.slice(0, 3)}</span>
                <span className="sr-only">{day}</span>
              </label>
              <input type="time" name={`opens-${weekday}`} aria-label={`${day} opens`} defaultValue={h?.opens_at.slice(0, 5) ?? '09:00'} step={900} className="field min-w-0 px-2" />
              <input type="time" name={`closes-${weekday}`} aria-label={`${day} closes`} defaultValue={h?.closes_at.slice(0, 5) ?? '17:00'} step={900} className="field min-w-0 px-2" />
            </div>
          );
        })}
      </fieldset>
      <fieldset className="grid grid-cols-2 items-center gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[4.75rem_minmax(0,1fr)_minmax(0,1fr)]">
        <legend className="sr-only">Daily break</legend>
        <label className="col-span-2 flex items-center gap-2 text-sm font-medium sm:col-span-1">
          <input type="checkbox" name="break-on" defaultChecked={Boolean(withBreak)} className="size-4 accent-brand-600" />
          Break
        </label>
        <input type="time" name="break-start" aria-label="Break starts" defaultValue={withBreak?.break_start?.slice(0, 5) ?? '13:00'} step={900} className="field min-w-0 px-2" />
        <input type="time" name="break-end" aria-label="Break ends" defaultValue={withBreak?.break_end?.slice(0, 5) ?? '14:00'} step={900} className="field min-w-0 px-2" />
        <p className="col-span-2 text-xs text-slate-500 sm:col-start-2">The same break every open day it fits in, for example lunch. No bookings during it.</p>
      </fieldset>
      <FormFeedback state={state} />
      <button type="submit" className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save opening hours'}</button>
    </form>
  );
}
