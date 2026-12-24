/** iCalendar files (RFC 5545): one booking for a customer, or a whole feed for the owner. */
export type CalendarEvent = {
  uid: string;
  start: Date;
  minutes: number;
  title: string;
  description?: string;
  url?: string;
  /** Pending bookings show as tentative in calendar apps. */
  status?: 'CONFIRMED' | 'TENTATIVE';
};

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
// Text values escape backslash, semicolon, comma and newlines.
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Lines longer than 75 octets are folded: CRLF followed by a space.
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 75) {
    let cut = 74;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 74) cut--;
    // Never cut an emoji in half: it is two UTF-16 units, and half of one is not valid text.
    if (/[\uD800-\uDBFF]/.test(rest[cut - 1])) cut--;
    out.push(rest.slice(0, cut));
    rest = ' ' + rest.slice(cut);
  }
  out.push(rest);
  return out.join('\r\n');
}

function vevent(e: CalendarEvent, now: Date) {
  const end = new Date(e.start.getTime() + e.minutes * 60_000);
  return [
    'BEGIN:VEVENT',
    `UID:${e.uid}@slotwise`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${text(e.title)}`,
    ...(e.description ? [`DESCRIPTION:${text(e.description)}`] : []),
    ...(e.url ? [`URL:${e.url}`] : []),
    ...(e.status ? [`STATUS:${e.status}`] : []),
    'END:VEVENT',
  ];
}

export function icsCalendar(events: CalendarEvent[], opts: { name?: string; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Slotwise//Booking//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    ...(opts.name ? [`X-WR-CALNAME:${text(opts.name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'] : []),
    ...events.flatMap((e) => vevent(e, now)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function icsFile(e: CalendarEvent, now = new Date()) {
  return icsCalendar([e], { now });
}
