import 'server-only';
import type Stripe from 'stripe';

/**
 * Stripe billing, switched on only when every key is present in the server's
 * environment. Without them the app still runs and the Upgrade button explains
 * that payments are not configured. Keys never reach the browser: nothing here
 * is prefixed with NEXT_PUBLIC_.
 */
type BillingEnv = {
  secretKey: string;
  webhookSecret: string;
  pricePro: string;
  supabaseSecretKey: string;
};

export function billingEnv(): BillingEnv | null {
  const env = {
    secretKey: process.env.STRIPE_SECRET_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    pricePro: process.env.STRIPE_PRICE_PRO,
    supabaseSecretKey: process.env.SUPABASE_SECRET_KEY,
  };
  if (Object.values(env).some((v) => !v)) return null;
  // A live key in a portfolio demo would charge real cards: refuse it.
  if (!env.secretKey!.startsWith('sk_test_') && !env.secretKey!.startsWith('rk_test_')) return null;
  return env as BillingEnv;
}

export const billingEnabled = () => billingEnv() !== null;

// Loaded on first use: the library touches the clock when it is imported,
// which Next.js does not allow while it prerenders the pages that import this file.
let client: Stripe | null = null;
export async function stripe(): Promise<Stripe> {
  const env = billingEnv();
  if (!env) throw new Error('Stripe is not configured');
  if (!client) {
    const { default: StripeClient } = await import('stripe');
    client = new StripeClient(env.secretKey, { appInfo: { name: 'Slotwise (concept)' } });
  }
  return client;
}

/** Statuses that keep Pro. past_due keeps it while Stripe retries the card. */
const PRO_STATUSES: ReadonlySet<Stripe.Subscription.Status> = new Set(['active', 'trialing', 'past_due']);

/**
 * Unpaid and paused subscriptions give the Free plan but still exist in Stripe.
 * Their owner goes to the Customer Portal, not to a new Checkout, which would
 * start a second subscription next to the old one.
 */
export function managedInPortal(b: { plan: string; stripe_customer_id: string | null; subscription_status: string | null }) {
  return Boolean(b.stripe_customer_id) && (b.plan === 'pro' || b.subscription_status === 'unpaid' || b.subscription_status === 'paused');
}

export type PlanState = {
  plan: 'free' | 'pro';
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

/** What the businesses row should say for a given subscription (pure, unit-tested). */
export function planFromSubscription(sub: Pick<Stripe.Subscription, 'id' | 'status' | 'cancel_at_period_end' | 'items'> | null): PlanState {
  if (!sub || !PRO_STATUSES.has(sub.status)) {
    return {
      plan: 'free',
      stripe_subscription_id: sub && sub.status !== 'canceled' ? sub.id : null,
      subscription_status: sub?.status ?? null,
      current_period_end: null,
      cancel_at_period_end: false,
    };
  }
  const end = sub.items.data.reduce<number | null>((max, item) => Math.max(max ?? 0, item.current_period_end), null);
  return {
    plan: 'pro',
    stripe_subscription_id: sub.id,
    subscription_status: sub.status,
    current_period_end: end ? new Date(end * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
  };
}
