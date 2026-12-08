import Link from 'next/link';

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="2" y="5" width="28" height="25" rx="7" fill="#3b54d9" />
        <rect x="2" y="5" width="28" height="8" rx="4" fill="#2f43b3" />
        <rect x="9" y="2" width="3" height="7" rx="1.5" fill="#141a2e" />
        <rect x="20" y="2" width="3" height="7" rx="1.5" fill="#141a2e" />
        <path d="M10 21.5l4 4 8-8.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Slotwise
    </Link>
  );
}
