import { afterEach, describe, expect, it, vi } from 'vitest';
import type Stripe from 'stripe';
import { billingEnv, managedInPortal, planFromSubscription } from '@/lib/billing';

type Sub = Pick<Stripe.Subscription, 'id' | 'status' | 'cancel_at_period_end' | 'items'>;
const sub = (status: Stripe.Subscription.Status, ends: number[] = [1_800_000_000], cancel = false): Sub => ({
  id: 'sub_123',
  status,
  cancel_at_period_end: cancel,
  items: { data: ends.map((current_period_end) => ({ current_period_end })) } as unknown as Stripe.ApiList<Stripe.SubscriptionItem>,
});

describe('planFromSubscription', () => {
  it('gives Pro for an active subscription, with the latest period end', () => {
    const state = planFromSubscription(sub('active', [1_700_000_000, 1_800_000_000]));
    expect(state.plan).toBe('pro');
    expect(state.stripe_subscription_id).toBe('sub_123');
    expect(state.current_period_end).toBe(new Date(1_800_000_000 * 1000).toISOString());
  });

  it('keeps Pro while Stripe retries a failed card (past_due) and during a trial', () => {
    expect(planFromSubscription(sub('past_due')).plan).toBe('pro');
    expect(planFromSubscription(sub('trialing')).plan).toBe('pro');
  });

  it('reports a cancellation scheduled for the end of the period', () => {
    expect(planFromSubscription(sub('active', undefined, true)).cancel_at_period_end).toBe(true);
  });

  it('drops to Free when the subscription is cancelled and forgets its id', () => {
    const state = planFromSubscription(sub('canceled'));
    expect(state).toMatchObject({ plan: 'free', stripe_subscription_id: null, current_period_end: null });
  });

  it('drops to Free for unpaid or incomplete subscriptions but keeps the id', () => {
    for (const status of ['unpaid', 'incomplete', 'incomplete_expired', 'paused'] as const) {
      const state = planFromSubscription(sub(status));
      expect(state.plan).toBe('free');
      expect(state.stripe_subscription_id).toBe('sub_123');
    }
  });

  it('gives Free when there is no subscription', () => {
    expect(planFromSubscription(null).plan).toBe('free');
  });
});

describe('managedInPortal', () => {
  const shop = (plan: string, subscription_status: string | null, stripe_customer_id: string | null = 'cus_1') => ({ plan, subscription_status, stripe_customer_id });

  it('sends Pro, unpaid and paused subscriptions to the portal instead of a second checkout', () => {
    expect(managedInPortal(shop('pro', 'active'))).toBe(true);
    expect(managedInPortal(shop('free', 'unpaid'))).toBe(true);
    expect(managedInPortal(shop('free', 'paused'))).toBe(true);
  });

  it('lets a shop without a live subscription start a checkout', () => {
    expect(managedInPortal(shop('free', null, null))).toBe(false);
    expect(managedInPortal(shop('free', 'canceled'))).toBe(false);
    expect(managedInPortal(shop('pro', null, null))).toBe(false);
  });
});

describe('billingEnv', () => {
  afterEach(() => vi.unstubAllEnvs());
  const all = { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_x', STRIPE_PRICE_PRO: 'price_x', SUPABASE_SECRET_KEY: 'sb_secret_x' };
  const stub = (env: Record<string, string>) => Object.entries(env).forEach(([k, v]) => vi.stubEnv(k, v));

  it('is on only when every key is present', () => {
    stub(all);
    expect(billingEnv()).not.toBeNull();
    vi.stubEnv('STRIPE_PRICE_PRO', '');
    expect(billingEnv()).toBeNull();
  });

  it('refuses a live Stripe key', () => {
    stub({ ...all, STRIPE_SECRET_KEY: 'sk_live_x' });
    expect(billingEnv()).toBeNull();
  });
});
