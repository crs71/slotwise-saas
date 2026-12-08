type Week = { label: string; count: number; current: boolean };

/** A small SVG bar chart: no chart library needed for eight bars. */
export function WeekChart({ weeks }: { weeks: Week[] }) {
  // 15% headroom so the number above the tallest bar is never cut off.
  const max = Math.max(4, ...weeks.map((w) => w.count)) * 1.15;
  const W = 560, H = 200, pad = 28, gap = 14;
  const barW = (W - gap * (weeks.length - 1)) / weeks.length;

  return (
    <figure className="mt-4">
      <svg viewBox={`0 0 ${W} ${H + pad}`} className="h-auto w-full" role="img"
        aria-label={`Bookings per week: ${weeks.map((w) => `${w.label} ${w.count}`).join(', ')}`}>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={H - H * f} y2={H - H * f} stroke="#e2e8f0" strokeDasharray="4 4" />
        ))}
        {weeks.map((w, i) => {
          const h = (w.count / max) * (H - 12);
          const x = i * (barW + gap);
          return (
            <g key={w.label}>
              <rect x={x} y={H - h} width={barW} height={Math.max(h, 2)} rx={6} fill={w.current ? '#3b54d9' : '#a5b4fc'} />
              <text x={x + barW / 2} y={H - h - 6} textAnchor="middle" fontSize="13" fill="#334155" fontWeight="600">{w.count}</text>
              <text x={x + barW / 2} y={H + 20} textAnchor="middle" fontSize="12" fill="#64748b">{w.label}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="sr-only">Weeks start on Monday. The darker bar is the current week.</figcaption>
    </figure>
  );
}
