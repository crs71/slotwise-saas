import { describe, expect, it } from 'vitest';
import { icsCalendar, icsFile } from '@/lib/ics';

describe('icsFile', () => {
  const start = new Date('2026-12-15T09:30:00Z');
  const ics = icsFile({ uid: 'abc', start, minutes: 45, title: 'Haircut, beard; trim', description: 'Line 1\nLine 2' }, new Date('2026-12-14T00:00:00Z'));

  it('has UTC start and end from the duration', () => {
    expect(ics).toContain('DTSTART:20261215T093000Z\r\n');
    expect(ics).toContain('DTEND:20261215T101500Z\r\n');
    expect(ics).toContain('DTSTAMP:20261214T000000Z\r\n');
  });

  it('escapes text and uses CRLF line endings', () => {
    expect(ics).toContain('SUMMARY:Haircut\\, beard\\; trim\r\n');
    expect(ics).toContain('DESCRIPTION:Line 1\\nLine 2\r\n');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('folds lines longer than 75 octets', () => {
    const long = icsFile({ uid: 'x', start, minutes: 30, title: 'Ș'.repeat(60) });
    for (const line of long.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(long).toContain('\r\n Ș');
  });

  it('never splits an emoji when it folds a line', () => {
    for (const shift of ['', 'a', 'ab', 'abc']) {
      const title = shift + '💈'.repeat(40);
      const folded = icsFile({ uid: 'x', start, minutes: 30, title });
      const received = new TextDecoder().decode(new TextEncoder().encode(folded));
      expect(received.replace(/\r\n /g, '')).toContain(`SUMMARY:${title}\r\n`);
      for (const line of folded.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});

describe('icsCalendar', () => {
  const now = new Date('2026-12-14T00:00:00Z');
  const feed = icsCalendar([
    { uid: 'a', start: new Date('2026-12-15T09:00:00Z'), minutes: 30, title: 'Haircut – Ana', status: 'CONFIRMED' },
    { uid: 'b', start: new Date('2026-12-15T10:00:00Z'), minutes: 45, title: 'Shave – Paul', status: 'TENTATIVE' },
  ], { name: 'Demo Barber Studio', now });

  it('holds every event, with its status', () => {
    expect(feed.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(feed).toContain('UID:a@slotwise\r\n');
    expect(feed).toContain('STATUS:TENTATIVE\r\n');
  });

  it('names the calendar and asks apps to refresh it hourly', () => {
    expect(feed).toContain('X-WR-CALNAME:Demo Barber Studio\r\n');
    expect(feed).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT1H\r\n');
  });

  it('is still a valid calendar with no events', () => {
    expect(icsCalendar([], { name: 'Empty', now })).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
  });
});
