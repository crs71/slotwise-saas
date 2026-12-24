// The database raises short codes (see book_slot in the migrations);
// this turns them into messages a customer understands.
const MESSAGES: Record<string, string> = {
  slot_taken: 'Someone just took this time. Please pick another one.',
  slot_in_past: 'This time has already passed. Please pick a later one.',
  too_far_ahead: 'You can book at most 60 days ahead. Please pick an earlier day.',
  outside_hours: 'The shop is closed at that time.',
  slot_not_aligned: 'Please pick one of the times shown.',
  plan_limit: 'This shop has reached its booking limit for the month. Please contact them directly.',
  business_not_found: 'This booking page does not exist.',
  service_not_found: 'This service is no longer available.',
  day_off: 'The shop is closed that day. Please pick another one.',
  booking_started: 'This booking has already started, so it can no longer be changed here.',
  booking_cancelled: 'This booking is cancelled. Please make a new one.',
  too_many_pending: 'You already have 3 requests waiting for this shop to confirm. Please wait for an answer before booking more.',
};

export function bookingError(message: string | undefined) {
  const code = Object.keys(MESSAGES).find((k) => message?.includes(k));
  return code ? MESSAGES[code] : 'Something went wrong. Please try again.';
}
