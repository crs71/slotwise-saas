import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Stripe from 'stripe';

const SECRET = 'whsec_test_secret';
const helper = new Stripe('sk_test_dummy');

function signed(payload: string, secret = SECRET) {
  return helper.webhooks.generateTestHeaderString({ payload, secret });
}
function post(body: string, signature?: string) {
  return new Request('http://localhost/api/stripe/webhook', {
    method: 'POST',
    body,
    headers: signature ? { 'stripe-signature': signature } : {},
  });
}
const event = (type: string) => JSON.stringify({ id: 'evt_1', object: 'event', type, data: { object: {} } });

describe('Stripe webhook', () => {
  beforeEach(() => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET);
    vi.stubEnv('STRIPE_PRICE_PRO', 'price_dummy');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_dummy');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:1');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('answers 503 when billing is not configured', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    const { POST } = await import('@/app/api/stripe/webhook/route');
    expect((await POST(post(event('invoice.paid')))).status).toBe(503);
  });

  it('rejects a request without a signature', async () => {
    const { POST } = await import('@/app/api/stripe/webhook/route');
    expect((await POST(post(event('customer.subscription.updated')))).status).toBe(400);
  });

  it('rejects a request signed with another secret', async () => {
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const body = event('customer.subscription.updated');
    expect((await POST(post(body, signed(body, 'whsec_attacker')))).status).toBe(400);
  });

  it('rejects a body changed after signing', async () => {
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const body = event('customer.subscription.updated');
    const tampered = body.replace('evt_1', 'evt_2');
    expect((await POST(post(tampered, signed(body)))).status).toBe(400);
  });

  it('accepts a correctly signed event it does not handle, without touching the database', async () => {
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const body = event('invoice.paid');
    const res = await POST(post(body, signed(body)));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ignored: 'invoice.paid' });
  });
});
