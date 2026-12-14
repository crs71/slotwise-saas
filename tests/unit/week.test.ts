import { describe, expect, it } from 'vitest';
import { addDays, mondayOf, parseDay } from '@/lib/week';

describe('week helpers', () => {
  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('finds the Monday of a week, also on a Sunday and across a month', () => {
    expect(mondayOf('2026-12-14')).toBe('2026-12-14'); // a Monday
    expect(mondayOf('2026-12-20')).toBe('2026-12-14'); // Sunday
    expect(mondayOf('2027-01-01')).toBe('2026-12-28'); // Friday
  });

  it('accepts only real calendar dates', () => {
    expect(parseDay('2026-12-14')).toBe('2026-12-14');
    expect(parseDay('2026-02-30')).toBeNull();
    expect(parseDay('14-12-2026')).toBeNull();
    expect(parseDay(['2026-12-14'])).toBeNull();
  });
});
