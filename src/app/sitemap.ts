import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return ['/', '/b/demo-barber', '/login', '/signup'].map((path) => ({ url: `${base}${path}` }));
}
