'use client';

/** Prints the week; the menu and the buttons are hidden on paper. */
export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="btn-ghost">Print</button>;
}
