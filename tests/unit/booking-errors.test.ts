import { describe, expect, it } from 'vitest';
import { bookingError } from '@/lib/booking-errors';

describe('bookingError', () => {
  it('turns database codes into customer messages', () => {
    expect(bookingError('ERROR: slot_taken')).toMatch(/took this time/);
    expect(bookingError('plan_limit')).toMatch(/limit/);
  });
  it('falls back to a generic message', () => {
    expect(bookingError(undefined)).toMatch(/went wrong/);
    expect(bookingError('duplicate key value')).toMatch(/went wrong/);
  });
  it('explains the pending-requests limit', () => {
    expect(bookingError('too_many_pending')).toMatch(/3 requests waiting/);
  });
  it('explains the 60-day limit', () => {
    expect(bookingError('too_far_ahead')).toMatch(/60 days/);
  });
  it('explains a day off', () => {
    expect(bookingError('day_off')).toMatch(/closed that day/);
  });
});
