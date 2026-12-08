'use client';

import { useFormStatus } from 'react-dom';

/** A submit button that disables itself and says so while its form is saving. */
export function SubmitButton({ children, pending = 'Saving…', className = 'btn-primary' }: { children: React.ReactNode; pending?: string; className?: string }) {
  const { pending: isPending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={isPending} aria-busy={isPending}>
      {isPending ? pending : children}
    </button>
  );
}
