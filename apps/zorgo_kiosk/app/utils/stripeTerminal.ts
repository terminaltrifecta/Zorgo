import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import type { OrderedItemData } from "@zorgo/shared";
import { Platform } from "react-native";
import type { AppDispatch, RootState } from "../redux/store";

// These are dynamically required at runtime to avoid a circular dependency
// issue between this util file and the sales slice (which itself imports
// functions from here).  Using `require` inside the helper keeps the import
// entirely runtime-level, preventing an evaluation cycle from breaking the
// module graph.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const salesSlice = require("../redux/slices/salesSlice");

// Extract only what we need (typing retained via `any` to avoid cross-file
// type bleed – the runtime objects will exist when the helper runs).
const {
  requestBluetoothPermissions,
  initializeSDK,
  discoverReaders,
  connectToReader: connectToReaderThunk,
  setConnectionError,
  setSdkInitialized,
  setConnectedReader,
} = salesSlice as any;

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

// New staging-compatible payment intent params
export interface PaymentIntentParamsStaging {
  cart: any; // Will be CartDataStaging
  time: number;
  locationId: string;
  promoCode?: string;
  paymentType?: string;
  franchiseId: number;
  customerInfo?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  };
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

// Payment intent creator for staging endpoint
export async function createPaymentIntentStaging(params: PaymentIntentParamsStaging) {
  const requestBody = {
    cart: params.cart,
    time: params.time,
    locationId: params.locationId,
    promoCode: params.promoCode,
    paymentType: params.paymentType || "POS", // Default to POS for terminal payments
    franchiseId: params.franchiseId,
    customerInfo: params.customerInfo,
  };

  console.log("🚀 Creating payment intent (staging)...");
  console.log("📍 API URL:", `${API_BASE_URL}/create-payment-intent-staging`);
  console.log("📦 Request body:", JSON.stringify(requestBody, null, 2));

  const response = await fetch(`${API_BASE_URL}/create-payment-intent-staging`, {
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

// Payment intent creator - shared across all restaurants (legacy)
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

// Main payment processing function for staging
export async function processPaymentStaging(
  terminalMethods: {
    retrievePaymentIntent: (clientSecret: string) => Promise<any>;
    collectPaymentMethod: (params: any) => Promise<any>;
    confirmPaymentIntent: (params: any) => Promise<any>;
  },
  params: PaymentIntentParamsStaging
): Promise<PaymentResult> {
  try {
    console.log(
      "🔧 processPaymentStaging called with terminal methods:",
      terminalMethods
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

    // 1. Create payment intent using staging endpoint
    const paymentIntentData = await createPaymentIntentStaging(params);

    // 2. Retrieve payment intent in Terminal SDK
    console.log(
      "🔍 About to retrieve payment intent with client_secret:",
      paymentIntentData.client_secret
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

// Main payment processing function (legacy)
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

export interface BackoffConfig {
  initialDelayMs?: number; // starting delay before 1st retry (default 1s)
  factor?: number; // multiplication factor per attempt (default 2)
  maxDelayMs?: number; // cap on delay (default 16s)
  maxRetries?: number; // overall retry limit (default 5)
}

export interface StripeTerminalSdk {
  initialize: () => Promise<any>;
  discoverReaders: (config: any) => Promise<any>;
  cancelDiscovering: () => Promise<any>;
  connectReader: (config: any, scanMode: string) => Promise<any>;
}

/** Sleep utility (promise-based timeout) */
const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

/**
 * Centralised, resilient reader-connection helper.
 *
 * Callers must provide:
 *   • sdk: object returned from `useStripeTerminal()`
 *   • locationId: Stripe Location ID to assign to the reader
 *   • dispatch / getState from Redux (usually available via hooks)
 *
 * The function returns the connected reader object or throws on failure.
 */
export async function connectToReader(
  sdk: StripeTerminalSdk,
  locationId: string,
  dispatch: AppDispatch,
  getState: () => RootState,
  backoff: BackoffConfig = {}
): Promise<any> {
  if (Platform.OS === "web") {
    // No hardware reader on web builds – just resolve null.
    return null;
  }

  // 1. Quick exit if a reader is already present in Redux.
  const existingReader =
    getState().sales?.stripeTerminal?.connectedReader || null;
  if (existingReader) {
    return existingReader;
  }

  // 2. Merge back-off defaults.
  const {
    initialDelayMs = 1000,
    factor = 2,
    maxDelayMs = 16000,
    maxRetries = 5,
  } = backoff;

  // 3. Permissions check.
  const permissionsOk: boolean = await dispatch(
    requestBluetoothPermissions()
  ).unwrap();
  if (!permissionsOk) {
    dispatch(setConnectionError?.("BLUETOOTH_PERMISSION_DENIED"));
    throw new Error("BLUETOOTH_PERMISSION_DENIED");
  }

  // 4. SDK initialisation (only if not already initialised).
  const sdkReady = getState().sales?.stripeTerminal?.sdkInitialized;
  if (!sdkReady) {
    const initResult = await dispatch(initializeSDK(sdk.initialize)).unwrap();
    dispatch(setSdkInitialized?.(true));
    if (initResult?.connectedReader) {
      dispatch(setConnectedReader?.(initResult.connectedReader));
      return initResult.connectedReader;
    }
  }

  // 5. Discovery + connect loop with exponential back-off.
  let attempt = 0;
  let delay = initialDelayMs;

  while (attempt <= maxRetries) {
    try {
      // a) Discover
      const discoveryConfig = {
        discoveryMethod: "bluetoothScan",
        simulated: false,
      };
      const discoveryResult = await sdk.discoverReaders(discoveryConfig);

      const readers: any[] = discoveryResult?.readers || discoveryResult; // fallback

      if (readers && readers.length > 0) {
        // b) Connect to first reader
        const connectionParams = {
          reader: readers[0],
          locationId,
          autoReconnectOnUnexpectedDisconnect: true,
        };
        const connectResult = await sdk.connectReader(
          connectionParams,
          "bluetoothScan"
        );

        if (connectResult?.reader) {
          dispatch(setConnectedReader?.(connectResult.reader));
          return connectResult.reader;
        }
        if (connectResult?.error) {
          throw new Error(connectResult.error.message || "CONNECT_FAILED");
        }
      }

      // No readers found – fall through to retry section
    } catch (err: any) {
      // Store the error but continue retrying unless max reached.
      dispatch(setConnectionError?.(String(err?.message || err)));
      if (attempt >= maxRetries) {
        throw err;
      }
    }

    // c) Exponential back-off before retrying
    await sleep(delay);
    delay = Math.min(delay * factor, maxDelayMs);
    attempt += 1;
  }

  // If we exit the loop, discovery failed.
  const finalError = "NO_READERS_FOUND";
  dispatch(setConnectionError?.(finalError));
  throw new Error(finalError);
}

export default {
  processPayment,
  processPaymentStaging,
  createPaymentIntent,
  createPaymentIntentStaging,
  connectToReader,
};
