import { describe, expect, it } from 'vitest';
import { icsFile } from '@/lib/ics';

describe('icsFile', () => {
  const start = new Date('2026-12-15T09:30:00Z');
  const ics = icsFile({ uid: 'abc', start, minutes: 45, title: 'Haircut, beard; trim', description: 'Line 1\nLine 2' }, new Date('2026-12-14T00:00:00Z'));

  it('has UTC start and end from the duration', () => {
    expect(ics).toContain('DTSTART:20261215T093000Z\r\n');
    expect(ics).toContain('DTEND:20261215T101500Z\r\n');
    expect(ics).toContain('DTSTAMP:20261214T000000Z\r\n');
  });

  it('escapes text and uses CRLF line endings', () => {
    expect(ics).toContain('SUMMARY:Haircut\\, beard\; trim\r\n');
    expect(ics).toContain('DESCRIPTION:Line 1\\nLine 2\r\n');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('folds lines longer than 75 octets', () => {
    const long = icsFile({ uid: 'x', start, minutes: 30, title: 'Ș'.repeat(60) });
    for (const line of long.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(long).toContain('\r\n Ș');
  });
});
