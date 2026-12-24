import { describe, expect, it } from 'vitest';
import { quarterHour } from '@/lib/hours';

describe('quarterHour', () => {
  const ok = (value: unknown) => quarterHour.safeParse(value).success;
  it('accepts times on the 15-minute grid', () => {
    for (const t of ['00:00', '09:15', '13:30', '23:45']) expect(ok(t)).toBe(true);
  });
  it('refuses times between the steps, which book_slot would refuse too', () => {
    for (const t of ['09:10', '17:59']) expect(ok(t)).toBe(false);
  });
  it('refuses what is not a time', () => {
    for (const t of ['24:00', '99:00', '9:00', '', null]) expect(ok(t)).toBe(false);
  });
});
