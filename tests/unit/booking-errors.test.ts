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
});
