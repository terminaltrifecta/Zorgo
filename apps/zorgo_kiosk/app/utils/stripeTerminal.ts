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
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface PaymentResult {
  success: boolean;
  paymentIntent?: any;
  error?: string;
}

// API Base URL - automatically uses localhost for development, production domain otherwise
const API_BASE_URL = "https://api.zorgotech.com";

// Connection token fetcher - shared across all restaurants
export async function fetchConnectionToken(
  locationId: number
): Promise<string> {
  try {
    console.log(
      `[STRIPE] Fetching connection token for location: ${locationId}`
    );
    console.log(`[STRIPE] API URL: ${API_BASE_URL}/connection-token`);
    console.log(
      `[STRIPE] Environment: ${__DEV__ ? "Development" : "Production"}`
    );

    const response = await fetch(`${API_BASE_URL}/connection-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locationId }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[STRIPE] Connection token fetch failed: Status ${response.status}, Body: ${errorText}`
      );
      throw new Error(`Failed to fetch connection token: ${response.status}`);
    }

    const data = await response.json();
    console.log("[STRIPE] Connection token fetched successfully");
    return data.secret;
  } catch (error) {
    console.error("[STRIPE] Connection token fetch error:", error);
    throw error;
  }
}

// Payment intent creator - shared across all restaurants
export async function createPaymentIntent(params: PaymentIntentParams) {
  const requestBody = {
    cart: params.cart,
    time: params.time,
    locationId: params.location.toString(), // Backend expects locationId as string
    hours: params.hours,
    promoCode: params.promoCode,
    paymentType: params.paymentType || "POS", // Default to POS for terminal payments
    franchiseId: params.franchiseId,
    firstName: params.firstName,
    lastName: params.lastName,
    phone: params.phone,
  };

  console.log("🚀 Creating payment intent...");
  console.log("📍 API URL:", `${API_BASE_URL}/create-payment-intent`);
  console.log("📦 Request body:", JSON.stringify(requestBody, null, 2));

  const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    let errorText: string;
    try {
      const errorData = await response.json();
      errorText = JSON.stringify(errorData, null, 2);
      console.error("❌ Error response body:", errorText);
    } catch (parseError) {
      errorText = await response.text();
      console.error("❌ Error response text:", errorText);
    }
    throw new Error(
      `Failed to create payment intent: ${response.status}\nError details: ${errorText}`
    );
  }

  const data = await response.json();
  console.log(
    "✅ Payment intent created successfully:",
    JSON.stringify(data, null, 2)
  );

  return {
    ...data.paymentIntent,
    client_secret: data.clientSecret,
  };
}

// Main payment processing function
export async function processPayment(
  terminalMethods: {
    retrievePaymentIntent: (clientSecret: string) => Promise<any>;
    collectPaymentMethod: (params: any) => Promise<any>;
    confirmPaymentIntent: (params: any) => Promise<any>;
  },
  params: PaymentIntentParams
): Promise<PaymentResult> {
  try {
    console.log(
      "🔧 processPayment called with terminal methods:",
      terminalMethods
    );
    console.log("🔧 terminalMethods type:", typeof terminalMethods);
    console.log(
      "🔧 has retrievePaymentIntent:",
      !!terminalMethods?.retrievePaymentIntent
    );

    if (!terminalMethods) {
      throw new Error(
        "Terminal methods object is undefined - SDK may not be initialized"
      );
    }

    if (!terminalMethods.retrievePaymentIntent) {
      throw new Error(
        "Terminal methods missing retrievePaymentIntent - check SDK initialization"
      );
    }

    // 1. Create payment intent
    const paymentIntentData = await createPaymentIntent(params);

    // 2. Retrieve payment intent in Terminal SDK
    console.log(
      "🔍 About to retrieve payment intent with client_secret:",
      paymentIntentData.client_secret
    );
    console.log(
      "🔍 Payment intent data:",
      JSON.stringify(paymentIntentData, null, 2)
    );

    const { paymentIntent, error: retrieveError } =
      await terminalMethods.retrievePaymentIntent(
        paymentIntentData.client_secret
      );

    if (retrieveError || !paymentIntent) {
      throw new Error(
        `Failed to retrieve payment intent: ${retrieveError?.message}`
      );
    }

    // 3. Collect payment method
    const { paymentIntent: collectedPaymentIntent, error: collectError } =
      await terminalMethods.collectPaymentMethod({ paymentIntent });

    if (collectError || !collectedPaymentIntent) {
      throw new Error(
        `Failed to collect payment method: ${collectError?.message}`
      );
    }

    // 4. Confirm payment
    const { paymentIntent: confirmedPaymentIntent, error: confirmError } =
      await terminalMethods.confirmPaymentIntent({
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

export default {
  // Export key functions from this file
  processPayment,
  // Add other exported functions as needed
};
