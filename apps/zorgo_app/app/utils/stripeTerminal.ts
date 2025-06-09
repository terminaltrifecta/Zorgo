import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import type { OrderedItemData } from "@zorgo/shared";

export interface PaymentIntentParams {
  cart: OrderedItemData[];
  time: number;
  location: number;
  hours?: any;
  promoCode?: string;
  paymentType?: string;
  franchiseId?: number;
}

export interface PaymentResult {
  success: boolean;
  paymentIntent?: any;
  error?: string;
}

// API Base URL - automatically uses localhost for development, production domain otherwise
const API_BASE_URL = __DEV__
  ? "http://localhost:3000"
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
      locationId: params.location.toString(), // Backend expects locationId as string
      hours: params.hours,
      promoCode: params.promoCode,
      paymentType: params.paymentType || "POS", // Default to POS for terminal payments
      franchiseId: params.franchiseId || 1, // Default franchiseId - should be passed from app state
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to create payment intent: ${response.status}`);
  }

  const data = await response.json();
  return {
    ...data.paymentIntent,
    client_secret: data.clientSecret,
  };
}

// Main payment processing function
export async function processPayment(
  terminal: ReturnType<typeof useStripeTerminal>,
  params: PaymentIntentParams
): Promise<PaymentResult> {
  try {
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
