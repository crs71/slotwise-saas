'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { time, todayIn } from '@/lib/format';
import { moveBooking, type MoveState } from './actions';

type Props = { id: string; slug: string; serviceId: string; timezone: string };

export function MoveForm({ id, slug, serviceId, timezone }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [state, action, pending] = useActionState<MoveState, FormData>(moveBooking, {});
  const [day, setDay] = useState('');
  const [result, setResult] = useState<{ day: string; slots: string[] | null } | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const min = todayIn(timezone);

  useEffect(() => {
    if (!day) return;
    let live = true;
    supabase.rpc('available_slots', { p_slug: slug, p_service: serviceId, p_day: day }).then(({ data, error }) => {
      if (live) setResult({ day, slots: error ? null : ((data as unknown as string[]) ?? []) });
    });
    return () => { live = false; };
  }, [supabase, slug, serviceId, day]);

  if (state.ok) return <p className="mt-5 font-medium text-emerald-700" role="status">Your booking is moved. The shop will confirm the new time.</p>;
  const slots = result && result.day === day ? result.slots : undefined;

  return (
    <details className="mt-5 rounded-xl border border-slate-200 p-4">
      <summary className="cursor-pointer font-medium text-brand-600">Change the time</summary>
      <form action={action} className="mt-4 space-y-4">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="start" value={start ?? ''} />
        <div>
          <label htmlFor="move-day" className="label">New day</label>
          <input id="move-day" type="date" className="field" min={min} value={day}
            onChange={(e) => { setDay(e.target.value); setStart(null); }} />
        </div>
        {day && (
          <fieldset>
            <legend className="label">New time <span className="font-normal text-slate-600">({timezone})</span></legend>
            {slots === undefined ? (
              <p className="text-sm text-slate-600">Loading free times…</p>
            ) : slots === null ? (
              <p className="text-sm text-red-700" role="alert">Could not load the free times. Please try again.</p>
            ) : slots.length === 0 ? (
              <p className="text-sm text-slate-600">No free times that day. Please try another day.</p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {slots.map((s) => (
                  <button key={s} type="button" aria-pressed={s === start} onClick={() => setStart(s)}
                    className={`rounded-lg border px-2 py-2 text-sm ${s === start ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                    {time(s, timezone)}
                  </button>
                ))}
              </div>
            )}
          </fieldset>
        )}
        {state.error && <p className="text-sm text-red-700" role="alert">{state.error}</p>}
        <button className="btn-primary" disabled={!start || pending}>{pending ? 'Moving…' : 'Move my booking'}</button>
      </form>
    </details>
  );
}
