import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { minutesBetween, todayIn } from '@/lib/format';

describe('minutesBetween', () => {
  it('reads the length of a booking, whatever the offset is written like', () => {
    expect(minutesBetween('2026-12-24T09:00:00+00:00', '2026-12-24T09:45:00+00:00')).toBe(45);
    expect(minutesBetween('2026-12-24T11:00:00+02:00', '2026-12-24T09:30:00Z')).toBe(30);
  });
});

describe('todayIn', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const nextDays = (now: string, n: number) => {
    vi.setSystemTime(new Date(now));
    return Array.from({ length: n }, (_, i) => todayIn('Europe/Bucharest', i));
  };

  it('uses the shop calendar, not UTC', () => {
    expect(nextDays('2026-12-14T22:30:00Z', 1)).toEqual(['2026-12-15']);
  });

  it('does not repeat a day when the clocks go back (25-hour day)', () => {
    // 00:30 on Sunday 25 October 2026 in Bucharest
    expect(nextDays('2026-10-24T21:30:00Z', 3)).toEqual(['2026-10-25', '2026-10-26', '2026-10-27']);
  });

  it('does not skip a day when the clocks go forward (23-hour day)', () => {
    // 23:30 on Saturday 28 March 2026 in Bucharest
    expect(nextDays('2026-03-28T21:30:00Z', 3)).toEqual(['2026-03-28', '2026-03-29', '2026-03-30']);
  });
});
