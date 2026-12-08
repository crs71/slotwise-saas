'use client';

import { useActionState, useState } from 'react';
import type { FormState } from './actions';
import { FormFeedback } from './form-feedback';

const ZONES = ['Europe/Bucharest', 'Europe/London', 'Europe/Berlin', 'Europe/Madrid', 'America/New_York'];

function toSlug(name: string) {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submitLabel: string;
  initial?: { name: string; slug: string; timezone: string };
};

export function BusinessForm({ action, submitLabel, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [name, setName] = useState(initial?.name ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="name" className="label">Business name</label>
        <input id="name" name="name" required maxLength={80} className="field" value={name}
          onChange={(e) => { setName(e.target.value); if (!slugEdited) setSlug(toSlug(e.target.value)); }} />
      </div>
      <div>
        <label htmlFor="slug" className="label">Booking page link</label>
        <div className="flex items-center rounded-lg border border-slate-300 bg-slate-50 text-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
          <span className="pl-3 text-slate-500">slotwise/b/</span>
          <input id="slug" name="slug" required maxLength={40} value={slug} aria-describedby="slug-hint"
            onChange={(e) => { setSlug(e.target.value.toLowerCase()); setSlugEdited(true); }}
            className="min-w-0 flex-1 rounded-r-lg bg-white px-2 py-2 outline-none" />
        </div>
        <p id="slug-hint" className="mt-1 text-xs text-slate-500">Lowercase letters, digits and dashes.</p>
      </div>
      <div>
        <label htmlFor="timezone" className="label">Time zone</label>
        <select id="timezone" name="timezone" className="field" defaultValue={initial?.timezone ?? 'Europe/Bucharest'}>
          {ZONES.map((z) => <option key={z} value={z}>{z.replace('_', ' ')}</option>)}
        </select>
      </div>
      <FormFeedback state={state} />
      <button type="submit" className="btn-primary" disabled={pending}>{pending ? 'Saving…' : submitLabel}</button>
    </form>
  );
}
