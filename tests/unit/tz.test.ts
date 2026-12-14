import { describe, expect, it } from 'vitest';
import { zonedTimeToUtc } from '@/lib/tz';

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
