import { sendConfirmationEmail } from "../../lib/zorgo/email";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";
import { buffer } from "micro";
import {
  formatName,
  getCustomer,
  fetchAndFormatCart,
  sendCartData,
  getOrderDetails,
  supabase,
} from "../../lib";
import { PostData } from "@zorgo/shared";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const endpointSecret = process.env.WEBHOOK_SECRET!;

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Stripe-Signature"
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawBody = await buffer(req);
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

  console.log("Webhook received:", event.type, event.id);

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
}

async function handlePaymentIntentSucceeded(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent;
  console.log(
    "Payment succeeded:",
    paymentIntent.id,
    "Amount:",
    paymentIntent.amount
  );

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

    // Get cart data and fallback customer info from the temporary order
    const {
      cart,
      timeRequested,
      location,
      promotion_id,
      firstName: posFirstName,
      lastName: posLastName,
      phone: posPhone,
    } = await fetchAndFormatCart(supabase, id);

    const { name, email: billingEmail, phone: billingPhone } =
      charge.billing_details || {};
    const { firstName: billingFirstName, lastName: billingLastName } = name
      ? formatName(name)
      : { firstName: undefined, lastName: undefined };

    const firstName = billingFirstName || posFirstName || "";
    const lastName = billingLastName || posLastName || "";
    const email = billingEmail || "";
    const phone = billingPhone || posPhone || "";

    if (!phone.trim()) {
      throw new Error(
        "No phone number available - required for customer identification"
      );
    }

    const customer = await getCustomer(
      supabase,
      firstName,
      lastName,
      email,
      phone
    );

    // Prepare order data for insertion
    const packageData: PostData = {
      customer_first_name: firstName,
      customer_last_name: lastName,
      email,
      phone_number: phone,
      location_id: location,
      time_requested: timeRequested,
      location: null,
      is_pickup: true,
      status_id: 1,
      cart,
      customer_id: customer.customer_id,
      promotion_id: promotion_id || null,
    };

    // Create the order in the database
    const createdOrder = await sendCartData(supabase, packageData);

    if (email) {
      try {
        const fullOrder = await getOrderDetails(createdOrder.order_id);
        const emailResult = await sendConfirmationEmail({ order: fullOrder });

        if (emailResult.success) {
          console.log("Email sent successfully");
        } else {
          console.warn("Email sending failed:", emailResult.error);
        }
      } catch (error: any) {
        console.error(
          "Error retrieving order details for email or sending email:",
          error.message
        );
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
    "Payment failed:",
    paymentIntent.id,
    "Error:",
    paymentIntent.last_payment_error?.message
  );

}
