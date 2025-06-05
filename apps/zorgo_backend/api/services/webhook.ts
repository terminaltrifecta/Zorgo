import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";
import { buffer } from "micro";
import { createClient } from "@supabase/supabase-js";
import { addMinutes } from "date-fns";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const endpointSecret = process.env.WEBHOOK_SECRET!;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

interface OrderedItemData {
  item_id: number;
  quantity: number;
  comments?: string;
  modifications: { modification_id: number }[];
}

interface CustomerData {
  customer_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
}

interface PostData {
  customer_first_name: string;
  customer_last_name: string;
  email: string;
  phone_number: string;
  location_id: number;
  time_requested: number;
  location: null;
  is_pickup: boolean;
  status_id: number;
  cart: OrderedItemData[];
  customer_id: number;
  promotion_id?: number | null;
}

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
  console.log("Charge succeeded:", charge.id, "Amount:", charge.amount);

  try {
    if (!charge.billing_details || !charge.billing_details.name) {
      throw new Error("Billing details or name is missing");
    }

    const id = charge.metadata?.id;
    const phone = charge.billing_details.phone!;
    const { firstName, lastName } = formatName(charge.billing_details.name);
    const email = charge.billing_details.email!;

    if (!id) {
      throw new Error("Order ID missing from charge metadata");
    }

    // Get cart data and customer info
    const { cart, timeRequested, location, promotion_id } =
      await fetchAndFormatCart(id);
    const customer = await getCustomer(firstName, lastName, email, phone);

    // Prepare order data
    const packageData: PostData = {
      customer_first_name: customer.first_name,
      customer_last_name: customer.last_name,
      email: customer.email,
      phone_number: customer.phone_number,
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
    await sendCartData(packageData);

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

function formatName(fullName: string) {
  if (!fullName) {
    throw new Error("Full name is missing");
  }

  const cleanedName = fullName.trim().replace(/\s+/g, " ");
  const [first, last] = cleanedName.split(" ");

  return {
    firstName: first.toLowerCase(),
    lastName: last.toLowerCase(),
  };
}

async function getCustomer(
  firstName: string,
  lastName: string,
  email: string,
  phone: string
): Promise<CustomerData> {
  let customerData: CustomerData | null = null;
  console.log("Get customer has been called", phone);

  try {
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .eq("email", email)
      .single();

    if (!error && data) {
      customerData = data;
    }
  } catch (err) {
    console.error("Error fetching customer data:", err);
    throw new Error("Failed to retrieve customer data");
  }

  if (customerData) {
    return customerData;
  }

  console.log("Customer not found or error occurred, creating new customer");

  try {
    const { data: newCustomerData, error: newCustomerError } = await supabase
      .from("customers")
      .insert([
        {
          first_name: firstName,
          last_name: lastName,
          email: email,
          phone_number: phone,
        },
      ])
      .select("*")
      .single();

    if (newCustomerError || !newCustomerData) {
      console.error(
        "Error creating new customer:",
        newCustomerError ? newCustomerError.message : "Unknown error"
      );
      throw new Error("Failed to insert customer");
    }

    return newCustomerData;
  } catch (err) {
    console.error("Error during customer creation:", err);
    throw new Error("Failed to retrieve or create customer data");
  }
}

async function fetchAndFormatCart(id: string): Promise<{
  cart: OrderedItemData[];
  timeRequested: number;
  location: number;
  promotion_id?: number;
}> {
  try {
    console.log("id", id);

    let { data, error } = await supabase
      .from("temporary_orders")
      .select("*")
      .eq("temporary_order_id", id)
      .limit(1)
      .single();

    if (error) {
      throw new Error(`Error fetching data: ${error.message}`);
    }

    if (!data || data.length === 0) {
      throw new Error("No data retrieved from Supabase");
    }

    return {
      cart: data.cart,
      timeRequested: data.time_requested,
      location: data.location_id,
      promotion_id: data.promotion_id,
    };
  } catch (err) {
    console.error(err);
    throw new Error("Failed to fetch and format cart data");
  }
}

async function sendCartData(postData: PostData) {
  try {
    if (!postData.cart || postData.cart.length === 0) {
      console.error("Cart is empty");
      throw new Error("Cart is empty");
    }

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .insert([
        {
          location_id: postData.location_id,
          customer_id: postData.customer_id,
          time_requested: postData.time_requested,
          location: postData.location,
          is_pickup: postData.is_pickup,
          status_id: postData.status_id,
          promotion_id: postData.promotion_id,
        },
      ])
      .select("order_id, time_placed, time_requested")
      .single();

    if (orderError) {
      console.error("Error creating order:", orderError.message);
      throw new Error("Failed to create new order");
    }

    console.log("Order created successfully:", orderData);

    const itemsToInsert = postData.cart.map((item) => ({
      order_id: orderData.order_id,
      item_id: item.item_id,
      quantity: item.quantity,
      comments: item.comments || "",
    }));

    const { data: insertedItems, error: itemsError } = await supabase
      .from("ordered_items")
      .insert(itemsToInsert)
      .select("ordered_item_id");

    if (itemsError) {
      console.error("Error inserting cart items:", itemsError.message);

      const { error: cleanupError } = await supabase
        .from("orders")
        .delete()
        .eq("order_id", orderData.order_id);

      if (cleanupError) {
        console.error("Error cleaning up order:", cleanupError.message);
      }

      throw new Error("Failed to insert cart items");
    }

    console.log("Cart items inserted successfully");

    const modificationsToInsert = postData.cart.flatMap((item, i) =>
      item.modifications.map((mod) => ({
        ordered_item_id: insertedItems[i].ordered_item_id,
        modification_id: mod.modification_id,
      }))
    );

    const { error: modsError } = await supabase
      .from("modified_ordered_items")
      .insert(modificationsToInsert);

    if (modsError) {
      console.error("Error inserting modifications:", modsError.message);
      throw new Error("Failed to insert modifications");
    }

    const readyTime = addMinutes(
      orderData.time_placed,
      orderData.time_requested
    );
    console.log(
      "Order processing completed successfully. Ready time:",
      readyTime
    );

    return orderData;
  } catch (error) {
    console.error("Unexpected error in sendCartData:", error);
    throw error;
  }
}
