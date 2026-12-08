'use client';

import { useActionState, useEffect, useRef } from 'react';
import { saveService, type FormState } from '../actions';
import { FormFeedback } from '../form-feedback';

type Props = { service?: { id: string; name: string; duration_min: number; price_cents: number } };

export function ServiceForm({ service }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveService, {});
  const formRef = useRef<HTMLFormElement>(null);
  const prefix = service ? `s-${service.id.slice(0, 8)}` : 'new';

  // Clear the "add" form after a successful save; edit forms keep their values.
  useEffect(() => {
    if (state.ok && !service) formRef.current?.reset();
  }, [state, service]);

  return (
    <form ref={formRef} action={action} className="grid gap-3 sm:grid-cols-[1fr_8rem_8rem_auto] sm:items-end">
      {service && <input type="hidden" name="id" value={service.id} />}
      <div>
        <label htmlFor={`${prefix}-name`} className="label">Service</label>
        <input id={`${prefix}-name`} name="name" required maxLength={80} defaultValue={service?.name} placeholder="Haircut" className="field" />
      </div>
      <div>
        <label htmlFor={`${prefix}-dur`} className="label">Minutes</label>
        <input id={`${prefix}-dur`} name="duration_min" type="number" min={5} max={480} step={5} required defaultValue={service?.duration_min ?? 30} className="field" />
      </div>
      <div>
        <label htmlFor={`${prefix}-price`} className="label">Price (€)</label>
        <input id={`${prefix}-price`} name="price" type="number" min={0} step="0.5" required defaultValue={service ? service.price_cents / 100 : ''} className="field" />
      </div>
      <button type="submit" className="btn-primary" disabled={pending}>{pending ? 'Saving…' : service ? 'Save' : 'Add service'}</button>
      <div className="sm:col-span-4"><FormFeedback state={state} /></div>
    </form>
  );
}
