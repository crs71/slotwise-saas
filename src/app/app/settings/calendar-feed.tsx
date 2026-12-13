'use client';

import { useActionState, useState } from 'react';
import { resetCalendarLink, type FormState } from '../actions';
import { FormFeedback } from '../form-feedback';

export function CalendarFeed({ url }: { url: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetCalendarLink, {});
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="calendar-url" className="sr-only">Private calendar link</label>
        <input id="calendar-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="field min-w-0 flex-1 font-mono text-xs" />
        <button type="button" onClick={copy} className="btn-ghost shrink-0">{copied ? 'Copied' : 'Copy link'}</button>
      </div>
      <p className="text-sm text-slate-600">
        In Google Calendar: <em>Other calendars → + → From URL</em>. In Outlook: <em>Add calendar → Subscribe from web</em>.
        Calendar apps refresh it every few hours. Requests waiting for you show as “(to confirm)”.
      </p>
      <p className="text-sm text-slate-600">The link works without a password, so share it only with people who may see your bookings. Customer emails are never in it.</p>
      <form action={action}>
        <button className="text-sm font-medium text-slate-700 underline underline-offset-2 hover:text-ink" disabled={pending}>
          {pending ? 'Making a new link…' : 'Make a new link (the old one stops working)'}
        </button>
      </form>
      <FormFeedback state={state} />
    </div>
  );
}
