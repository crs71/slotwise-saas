'use client';

import { useActionState } from 'react';
import { cancelBooking, type CancelState } from './actions';

export function CancelForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<CancelState, FormData>(cancelBooking, {});
  if (state.ok) return <p className="mt-5 font-medium text-emerald-700" role="status">This booking is cancelled. The time is free again for other customers.</p>;
  return (
    <form action={action} className="mt-5">
      <input type="hidden" name="id" value={id} />
      {state.error && <p className="mb-3 text-sm text-red-700" role="alert">{state.error}</p>}
      <button className="btn-ghost" disabled={pending}>{pending ? 'Cancelling…' : 'Cancel this booking'}</button>
    </form>
  );
}
