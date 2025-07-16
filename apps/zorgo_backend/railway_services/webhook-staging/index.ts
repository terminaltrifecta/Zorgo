import express from 'express';
import cors from 'cors';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import bodyParser from 'body-parser';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

// Stripe setup
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const endpointSecret = process.env.WEBHOOK_SECRET!;

// CORS setup
app.use(cors());

// Raw body parser for webhook signature verification
app.use('/webhook', bodyParser.raw({ type: 'application/json' }));

// JSON parser for other routes
app.use(express.json());

// Interface for the staging cart structure
interface CartItemDataStaging {
  item_id: number;
  item_name: string;
  quantity: number;
  base_price: number;
  comments?: string;
  components: ComponentSelection[];
}

interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number;
  quantity_servings?: number;
  price_per_serving_at_order?: number;
  is_base_component?: boolean;
  upcharge_price?: number;
}

interface CartDataStaging {
  items: CartItemDataStaging[];
}

// Utility functions - keeping identical to original Vercel version
function formatName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(' ');
  const firstName = parts[0] || '';
  const lastName = parts.slice(1).join(' ') || '';
  return { firstName, lastName };
}

async function fetchAndFormatCartStaging(
  supabase: any,
  id: string
): Promise<{
  cart: CartDataStaging;
  timeRequested: number;
  location: number;
  promotion_id?: number;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
}> {
  try {
    console.log("Fetching staging temporary order id:", id);

    let { data, error } = await supabase
      .schema("staging")
      .from("temporary_orders")
      .select("*")
      .eq("temporary_order_id", id)
      .limit(1)
      .single();

    if (error) {
      throw new Error(`Error fetching data: ${error.message}`);
    }

    if (!data) {
      throw new Error("No data retrieved from Supabase");
    }

    console.log(`[FETCH_CART_STAGING LOG] Raw database data:`, {
      first_name: data.first_name,
      last_name: data.last_name,
      phone: data.phone,
      email: data.email,
      cart_length: data.cart?.items?.length || 0,
      promotion_id: data.promotion_id,
    });

    const formattedResult = {
      cart: data.cart,
      timeRequested: data.time_requested,
      location: data.location_id,
      promotion_id: data.promotion_id,
      firstName: data.first_name || null,
      lastName: data.last_name || null,
      phone: data.phone || null,
      email: data.email || null,
    };

    console.log(`[FETCH_CART_STAGING LOG] Formatted result:`, {
      firstName: formattedResult.firstName,
      lastName: formattedResult.lastName,
      phone: formattedResult.phone,
      email: formattedResult.email,
      cart_length: formattedResult.cart?.items?.length || 0,
    });

    return formattedResult;
  } catch (err) {
    console.error(err);
    throw new Error("Failed to fetch and format cart data");
  }
}

async function sendConfirmationEmailStaging(
  orderId: number
): Promise<{ success: boolean; error?: string; data?: any }> {
  try {
    console.log("Sending confirmation email for staging order:", orderId);

    // For now, return success without actually sending email
    // This can be enhanced later to format the email with the new schema structure
    console.log(
      "Email sending logic for staging order - implementation needed"
    );

    return {
      success: true,
      data: { message: "Staging email functionality placeholder" },
    };
  } catch (error: any) {
    console.error("Error sending staging email:", error);
    return { success: false, error: error.message };
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'webhook-staging',
    timestamp: new Date().toISOString()
  });
});

// Webhook handler - keeping identical logic to original
app.post('/webhook', async (req: any, res: any) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Stripe-Signature"
  );

  const rawBody = req.body;
  const sig = req.headers["stripe-signature"];
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig as string,
      endpointSecret
    );
  } catch (err: any) {
    console.error("Webhook signature verification failed:", err.message);
    return res
      .status(400)
      .json({ error: "Webhook signature verification failed" });
  }

  console.log("Webhook received (staging):", event.type, event.id);

  try {
    switch (event.type) {
      case "payment_intent.succeeded":
        await handlePaymentIntentSucceeded(event);
        break;
      case "charge.succeeded":
        await handleChargeSucceeded(event);
        break;
      case "payment_intent.payment_failed":
        await handlePaymentIntentFailed(event);
        break;
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true, eventType: event.type });
  } catch (error: any) {
    console.error("Webhook processing error:", error);
    res
      .status(500)
      .json({ error: "Webhook processing failed", details: error.message });
  }
});

// Root endpoint redirects to webhook for backward compatibility
app.post('/', (req, res) => {
  res.redirect(308, '/webhook');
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

app.options('/webhook', (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Stripe-Signature"
  );
  res.status(200).end();
});

async function handlePaymentIntentSucceeded(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent;
  console.log(
    "Payment succeeded (staging):",
    paymentIntent.id,
    "Amount:",
    paymentIntent.amount
  );
}

async function handleChargeSucceeded(event: Stripe.Event) {
  const charge = event.data.object as Stripe.Charge;
  console.log(
    "Charge succeeded (staging):",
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

    // Get cart data and customer info from the temporary order
    const {
      cart,
      timeRequested,
      location,
      promotion_id,
      firstName: posFirstName,
      lastName: posLastName,
      phone: posPhone,
      email: posEmail,
    } = await fetchAndFormatCartStaging(supabase, id);

    const {
      name,
      email: billingEmail,
      phone: billingPhone,
    } = charge.billing_details || {};
    const { firstName: billingFirstName, lastName: billingLastName } = name
      ? formatName(name)
      : { firstName: undefined, lastName: undefined };

    const firstName = billingFirstName || posFirstName || "";
    const lastName = billingLastName || posLastName || "";
    const email = billingEmail || posEmail || "";
    const phone = billingPhone || posPhone || "";

    if (!phone.trim()) {
      throw new Error(
        "No phone number available - required for customer identification"
      );
    }

    // Call the new RPC function to create the order
    const { data: rpcResult, error: rpcError } = await supabase.rpc(
      "create_customer_order_from_temp",
      {
        p_temporary_order_id: parseInt(id),
      }
    );

    if (rpcError) {
      console.error("RPC function error:", rpcError.message);
      throw new Error(`Failed to create order via RPC: ${rpcError.message}`);
    }

    const orderId = rpcResult.order_id;
    console.log("Order created successfully via RPC:", orderId);

    // Send confirmation email if email is available
    if (email) {
      try {
        const emailResult = await sendConfirmationEmailStaging(orderId);

        if (emailResult.success) {
          console.log("Email sent successfully");
        } else {
          console.warn("Email sending failed:", emailResult.error);
        }
      } catch (error: any) {
        console.error("Error sending confirmation email:", error.message);
      }
    }

    console.log(
      "Order placed successfully for charge:",
      charge.id,
      "Amount:",
      charge.amount,
      "Application Fee:",
      charge.application_fee_amount
    );
  } catch (error: any) {
    console.error("Error processing charge succeeded:", error.message);
    throw error;
  }
}

async function handlePaymentIntentFailed(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent;
  console.log(
    "Payment failed (staging):",
    paymentIntent.id,
    "Error:",
    paymentIntent.last_payment_error?.message
  );
}

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({
    error: "Route not found",
    service: "webhook-staging",
    path: req.path,
    method: req.method
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Webhook Staging Service running on port ${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
});