import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import { OrderedItem } from "../interfaces";
import { WorkingOrder } from "../redux/slices/salesSlice";

export interface PaymentIntentParams {
  cart: OrderedItem[];
  time: number;
  locationId: number;
  paymentType: string;
  franchiseId: number;
  promoCode?: string;
  name: string;
  phone: string;
}

export interface PaymentResult {
  success: boolean;
  paymentIntent?: any;
  error?: string;
}

// API Base URL - automatically uses localhost for development, production domain otherwise
const API_BASE_URL = __DEV__
  ? "http://localhost:3000/api"
  : "https://api.zorgotech.com";

// Connection token fetcher - shared across all restaurants
export async function fetchConnectionToken(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/connection-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch connection token: ${response.status}`);
  }

  const { secret } = await response.json();
  return secret;
}

// Payment intent creator - shared across all restaurants
export async function createPaymentIntent(params: PaymentIntentParams) {
  const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cart: params.cart,
      time: params.time,
      locationId: params.locationId,
      paymentType: params.paymentType,
      franchiseId: params.franchiseId,
      promoCode: params.promoCode,
      name: params.name,
      phone: params.phone,
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to create payment intent: ${response.status}`);
  }

  const data = await response.json();
  return data.paymentIntent;
}

// Main payment processing function
export async function processPayment(
  order: WorkingOrder,
  locationId: number,
  franchiseId: number,
  terminal: ReturnType<typeof useStripeTerminal>
): Promise<PaymentResult> {
  try {
    const params: PaymentIntentParams = {
      cart: order.items,
      time: 20,
      locationId: locationId,
      paymentType: "POS",
      franchiseId: franchiseId,
      name: order.customer.first_name || "",
      phone: order.customer.phone_number || "",
    };

    // 1. Create payment intent
    const paymentIntentData = await createPaymentIntent(params);

    // 2. Retrieve payment intent in Terminal SDK
    const { paymentIntent, error: retrieveError } =
      await terminal.retrievePaymentIntent(paymentIntentData.client_secret);

    if (retrieveError || !paymentIntent) {
      throw new Error(
        `Failed to retrieve payment intent: ${retrieveError?.message}`
      );
    }

    // 3. Collect payment method
    const { paymentIntent: collectedPaymentIntent, error: collectError } =
      await terminal.collectPaymentMethod({ paymentIntent });

    if (collectError || !collectedPaymentIntent) {
      throw new Error(
        `Failed to collect payment method: ${collectError?.message}`
      );
    }

    // 4. Confirm payment
    const { paymentIntent: confirmedPaymentIntent, error: confirmError } =
      await terminal.confirmPaymentIntent({
        paymentIntent: collectedPaymentIntent,
      });

    if (confirmError) {
      throw new Error(`Failed to confirm payment: ${confirmError?.message}`);
    }

    return { success: true, paymentIntent: confirmedPaymentIntent };
  } catch (error) {
    console.error("Payment error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
