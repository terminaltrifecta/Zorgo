import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";
import { buffer } from "micro";
import {
  formatName,
  getCustomer,
  fetchAndFormatCart,
  sendCartData,
  supabase,
} from "../../lib";
import type { CustomerData, PostData } from "@zorgo/shared";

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

  // TODO: Add business logic (update database, send emails, etc.)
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
    let firstName;
    let lastName;
    let email;
    let phone;

    if (!id) {
      throw new Error("Order ID missing from charge metadata");
    }

    // Get cart data and customer info
    const {
      cart,
      timeRequested,
      location,
      promotion_id,
      firstName: POSfirstName,
      lastName: POSlastName,
      phone: POSphone,
    } = await fetchAndFormatCart(supabase, id);
    console.log(`[WEBHOOK LOG] POSphone from fetchAndFormatCart: ${POSphone}`);

    if (charge.billing_details?.name) {
      console.log("[WEBHOOK LOG] Using charge.billing_details");
      console.log(`[WEBHOOK LOG] billing_details object:`, {
        name: charge.billing_details.name,
        email: charge.billing_details.email,
        phone: charge.billing_details.phone,
        address: charge.billing_details.address,
      });

      const formattedName = formatName(charge.billing_details.name);
      firstName = formattedName.firstName;
      lastName = formattedName.lastName;
      email = charge.billing_details?.email ?? "";
      phone = charge.billing_details?.phone ?? "";
      console.log(`[WEBHOOK LOG] Phone from billing_details: "${phone}"`);

      // If billing details doesn't have phone, check if POS has it
      if (!phone || phone.trim() === "") {
        console.log(
          `[WEBHOOK LOG] No phone in billing_details, checking POS data`
        );
        if (POSphone && POSphone.trim() !== "") {
          phone = POSphone;
          console.log(`[WEBHOOK LOG] Using POS phone: "${phone}"`);
        } else {
          console.error(
            `[WEBHOOK LOG] ERROR: No phone number available in billing_details or POS data`
          );
          throw new Error(
            "No phone number available - required for customer identification"
          );
        }
      }
    } else {
      console.log("[WEBHOOK LOG] Using POS details (no billing_details.name)");
      firstName = POSfirstName || "";
      lastName = POSlastName || "";

      if (POSphone && POSphone.trim() !== "") {
        phone = POSphone;
        console.log(`[WEBHOOK LOG] Using POS phone: "${phone}"`);
      } else {
        console.error(
          `[WEBHOOK LOG] ERROR: No phone number available in POS data and no billing_details`
        );
        throw new Error(
          "No phone number available - required for customer identification"
        );
      }
    }

    console.log(`[WEBHOOK LOG] Final values before getCustomer:`, {
      firstName,
      lastName,
      email: email || "",
      phone,
    });

    const customer = await getCustomer(
      supabase,
      firstName,
      lastName,
      email || "",
      phone
    );

    // Prepare order data
    const packageData: PostData = {
      location_id: location,
      time_requested: timeRequested,
      location: null,
      is_pickup: true,
      status_id: 1,
      cart: cart,
      customer_id: customer.customer_id,
      promotion_id: promotion_id || null,
    };

    // Create the order
    await sendCartData(supabase, packageData);

    console.log("Order placed successfully for charge:", charge.id);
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

  // TODO: Add business logic
}
