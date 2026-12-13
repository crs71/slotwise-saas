import type { Metadata } from 'next';
import { NotFoundView } from '@/components/not-found-view';

export const metadata: Metadata = { title: 'Booking page not found' };

export default function BookingNotFound() {
  return <NotFoundView title="No booking page at this address" text="Check the link with the business: the address may have changed." />;
}
