import { describe, expect, it } from 'vitest';
import { monthRange, zonedTimeToUtc } from '@/lib/tz';

describe('zonedTimeToUtc', () => {
  it('winter time in Bucharest is UTC+2', () => {
    expect(zonedTimeToUtc('2026-12-15', '09:30', 'Europe/Bucharest').toISOString()).toBe('2026-12-15T07:30:00.000Z');
  });
  it('summer time in Bucharest is UTC+3', () => {
    expect(zonedTimeToUtc('2026-07-01', '18:00', 'Europe/Bucharest').toISOString()).toBe('2026-07-01T15:00:00.000Z');
  });
  it('New York, on the day the clocks go back', () => {
    expect(zonedTimeToUtc('2026-11-01', '12:00', 'America/New_York').toISOString()).toBe('2026-11-01T17:00:00.000Z');
  });
  it('London in winter is UTC', () => {
    expect(zonedTimeToUtc('2026-01-10', '00:15', 'Europe/London').toISOString()).toBe('2026-01-10T00:15:00.000Z');
  });
});

describe('monthRange', () => {
  const range = (zone: string, now: string) => {
    const { from, to } = monthRange(zone, new Date(now));
    return [from.toISOString(), to.toISOString()];
  };
  it('runs from local midnight to local midnight, across a year', () => {
    expect(range('Europe/Bucharest', '2026-12-24T10:00:00Z')).toEqual(['2026-11-30T22:00:00.000Z', '2026-12-31T22:00:00.000Z']);
  });
  it('uses the offset of each end in a month when the clocks change', () => {
    expect(range('Europe/Bucharest', '2026-10-10T10:00:00Z')).toEqual(['2026-09-30T21:00:00.000Z', '2026-10-31T22:00:00.000Z']);
  });
  it('is the month on the shop clock, not the UTC one', () => {
    expect(range('America/New_York', '2026-12-01T02:00:00Z')[0]).toBe('2026-11-01T04:00:00.000Z');
  });
});
