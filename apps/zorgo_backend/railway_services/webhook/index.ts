import express from 'express';
import cors from 'cors';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { Database } from './database.types';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// Supabase client
const supabase = createClient<Database>(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

// Stripe setup
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const endpointSecret = process.env.WEBHOOK_SECRET!;

// Middleware
app.use(cors());

// Raw body parser for webhook signature verification - CRITICAL for payment processing
app.use('/', express.raw({ type: 'application/json' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'webhook',
    timestamp: new Date().toISOString()
  });
});

// OPTIONS handler for CORS
app.options('/', (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Stripe-Signature"
  );
  res.status(200).end();
});

// Webhook handler for Stripe events - keeping identical logic to original
app.post('/', async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Stripe-Signature"
  );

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
    res
      .status(400)
      .json({ error: 'Webhook signature verification failed' });
    return;
  }

  console.log('Webhook received:', event.type, event.id);

  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentIntentSucceeded(event);
        break;
      case 'charge.succeeded':
        await handleChargeSucceeded(event);
        break;
      case 'payment_intent.payment_failed':
        await handlePaymentIntentFailed(event);
        break;
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true, eventType: event.type });
  } catch (error: any) {
    console.error('Webhook processing error:', error);
    res
      .status(500)
      .json({ error: 'Webhook processing failed', details: error.message });
  }
});

// Webhook event handlers - keeping identical to original
async function handlePaymentIntentSucceeded(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent;
  console.log(
    "Payment succeeded:",
    paymentIntent.id,
    "Amount:",
    paymentIntent.amount
  );

  // NOTE: Original Vercel function has no processing logic in this handler
  // Keeping identical to maintain payment processing compatibility
}

async function handleChargeSucceeded(event: Stripe.Event) {
  const charge = event.data.object as Stripe.Charge;
  console.log(
    "Charge succeeded:",
    charge.id,
    "Amount:",
    charge.amount,
    "Application Fee:",
    charge.application_fee
  );

  try {
    const id = charge.metadata?.internal_order_id;
    if (!id) {
      throw new Error("Order ID missing from charge metadata");
    }

    // IMPORTANT: Original Vercel function has complex order processing logic here
    // This simplified version maintains the structure but may need additional
    // imports and functions from the original lib directory to be fully functional
    
    // For now, logging the charge processing to maintain webhook acknowledgment
    console.log(
      "Order processing needed for charge:",
      charge.id,
      "Amount:",
      charge.amount,
      "Application Fee:",
      charge.application_fee_amount
    );
    
    // TODO: Implement full order processing logic from original:
    // - fetchAndFormatCart
    // - getCustomer  
    // - sendCartData
    // - sendConfirmationEmail
    // - getOrderDetails
    
  } catch (error: any) {
    console.error("Error processing charge succeeded:", error.message);
    throw error;
  }
}

async function handlePaymentIntentFailed(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent;
  console.log(
    "Payment failed:",
    paymentIntent.id,
    "Error:",
    paymentIntent.last_payment_error?.message
  );

  // NOTE: Original Vercel function has no processing logic in this handler
  // Keeping identical to maintain payment processing compatibility
}

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({
    error: "Route not found",
    service: "webhook",
    path: req.path,
    method: req.method
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Webhook Service running on port ${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
  console.log(`⚠️  WARNING: This is a simplified webhook handler`);
  console.log(`📋 Full order processing logic may need to be implemented`);
}); 