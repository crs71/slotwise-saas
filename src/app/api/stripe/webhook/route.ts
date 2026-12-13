import type Stripe from 'stripe';
import { billingEnv, planFromSubscription, stripe } from '@/lib/billing';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Stripe webhook. The signature is checked against the raw body before anything
 * else; an unsigned or tampered request gets a 400 and changes nothing.
 *
 * The handler never trusts the subscription inside the event: it fetches the
 * current state from Stripe, so retries and events arriving out of order still
 * end with the right plan.
 */
const HANDLED = new Set<Stripe.Event.Type>([
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
]);

export async function POST(request: Request) {
  const env = billingEnv();
  if (!env) return new Response('Billing is not configured', { status: 503 });

  const signature = request.headers.get('stripe-signature');
  if (!signature) return new Response('Missing signature', { status: 400 });

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = (await stripe()).webhooks.constructEvent(body, signature, env.webhookSecret);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  if (!HANDLED.has(event.type)) return Response.json({ received: true, ignored: event.type });

  const db = createAdminClient();
  const { data: seen } = await db.from('stripe_events').select('id').eq('id', event.id).maybeSingle();
  if (seen) return Response.json({ received: true, duplicate: true });

  try {
    await apply(event, db);
  } catch (error) {
    console.error('stripe webhook failed', event.id, error);
    return new Response('Webhook handler failed', { status: 500 }); // Stripe retries
  }

  await db.from('stripe_events').insert({ id: event.id, type: event.type });
  return Response.json({ received: true });
}

type Admin = ReturnType<typeof createAdminClient>;

async function apply(event: Stripe.Event, db: Admin) {
  let customerId: string | null = null;
  let subscriptionId: string | null = null;
  let businessId: string | null = null;

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.mode !== 'subscription') return;
    customerId = idOf(session.customer);
    subscriptionId = idOf(session.subscription);
    businessId = session.client_reference_id ?? session.metadata?.business_id ?? null;
  } else {
    const sub = event.data.object as Stripe.Subscription;
    customerId = idOf(sub.customer);
    subscriptionId = sub.id;
    businessId = sub.metadata?.business_id ?? null;
  }

  // Find the shop: the id we put in the metadata, else the saved customer id.
  let query = db.from('businesses').select('id, stripe_subscription_id');
  query = businessId ? query.eq('id', businessId) : query.eq('stripe_customer_id', customerId ?? '');
  const { data: business } = await query.maybeSingle();
  if (!business) return; // e.g. the demo shop was reset since; nothing to update

  // A shop has one subscription. An event for an older, replaced one is ignored.
  if (business.stripe_subscription_id && subscriptionId && business.stripe_subscription_id !== subscriptionId
      && event.type !== 'checkout.session.completed') {
    const current = await (await stripe()).subscriptions.retrieve(business.stripe_subscription_id);
    if (current.status !== 'canceled') return;
  }

  const sub = subscriptionId ? await (await stripe()).subscriptions.retrieve(subscriptionId) : null;
  const state = planFromSubscription(sub);
  const { error } = await db.from('businesses')
    .update({ ...state, ...(customerId ? { stripe_customer_id: customerId } : {}) })
    .eq('id', business.id);
  if (error) throw error;
}

function idOf(value: string | { id: string } | null | undefined) {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}
