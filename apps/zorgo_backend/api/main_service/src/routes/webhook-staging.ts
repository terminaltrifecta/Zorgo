import express from 'express';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const router = express.Router();

// Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

// Stripe setup
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const endpointSecret = process.env.WEBHOOK_SECRET!;

// Health check for this specific route
router.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'webhook-staging',
    timestamp: new Date().toISOString()
  });
});

// Webhook handler for Stripe events (staging)
router.post('/', async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Stripe-Signature");

  const rawBody = req.body;
  const sig = req.headers['stripe-signature'];
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig as string,
      endpointSecret
    );
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    res.status(400).json({ error: 'Webhook signature verification failed' });
    return;
  }

  console.log('Staging webhook received:', event.type, event.id);

  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentIntentSucceededStaging(event);
        break;
      case 'charge.succeeded':
        await handleChargeSucceededStaging(event);
        break;
      case 'payment_intent.payment_failed':
        await handlePaymentIntentFailedStaging(event);
        break;
      default:
        console.log(`Unhandled staging event type: ${event.type}`);
    }

    res.json({ received: true, eventType: event.type, environment: 'staging' });
  } catch (error: any) {
    console.error('Staging webhook processing error:', error);
    res.status(500).json({ error: 'Staging webhook processing failed', details: error.message });
  }
});

// Staging webhook event handlers
async function handlePaymentIntentSucceededStaging(event: Stripe.Event) {
  console.log('Staging payment intent succeeded:', event.id);
  // TODO: Implement staging payment success logic
}

async function handleChargeSucceededStaging(event: Stripe.Event) {
  console.log('Staging charge succeeded:', event.id);
  // TODO: Implement staging charge success logic
}

async function handlePaymentIntentFailedStaging(event: Stripe.Event) {
  console.log('Staging payment intent failed:', event.id);
  // TODO: Implement staging payment failure logic
}

// OPTIONS handler for CORS
router.options('/', (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Stripe-Signature");
  res.status(200).end();
});

export default router;