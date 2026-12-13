import { notFound } from 'next/navigation';

// The proxy rewrites unknown /b/<slug> addresses here. Calling notFound() while
// the page is prerendered stores it as a 404, so the status survives in production.
export default function BookingNotFound() {
  notFound();
}
