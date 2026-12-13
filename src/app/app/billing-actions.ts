'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { billingEnabled, stripe } from '@/lib/billing';
import { requireBusiness } from '@/lib/dal';

/** The address Stripe sends the customer back to. SITE_URL wins when it is set. */
async function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/**
 * Starts Stripe Checkout for the Pro plan. The plan itself changes only when the
 * signed webhook arrives, never here: a redirect back to the app proves nothing.
 */
export async function startCheckout() {
  if (!billingEnabled()) redirect('/app/settings?billing=off');
  const { user, business } = await requireBusiness();
  if (business.plan === 'pro' && business.stripe_customer_id) return openPortal();

  const base = await siteUrl();
  const session = await (await stripe()).checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: process.env.STRIPE_PRICE_PRO!, quantity: 1 }],
    client_reference_id: business.id,
    metadata: { business_id: business.id },
    subscription_data: { metadata: { business_id: business.id } },
    ...(business.stripe_customer_id ? { customer: business.stripe_customer_id } : { customer_email: user.email }),
    allow_promotion_codes: false,
    success_url: `${base}/app/settings?checkout=success`,
    cancel_url: `${base}/app/settings?checkout=cancelled`,
  });
  if (!session.url) redirect('/app/settings?billing=error');
  redirect(session.url);
}

/** Stripe's Customer Portal: change card, see invoices, cancel. */
export async function openPortal() {
  if (!billingEnabled()) redirect('/app/settings?billing=off');
  const { business } = await requireBusiness();
  if (!business.stripe_customer_id) redirect('/app/settings');
  const session = await (await stripe()).billingPortal.sessions.create({
    customer: business.stripe_customer_id,
    return_url: `${await siteUrl()}/app/settings`,
  });
  redirect(session.url);
}
