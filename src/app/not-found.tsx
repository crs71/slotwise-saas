import type { Metadata } from 'next';
import { NotFoundView } from '@/components/not-found-view';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return <NotFoundView title="This page does not exist" text="The link may be old or mistyped." />;
}
