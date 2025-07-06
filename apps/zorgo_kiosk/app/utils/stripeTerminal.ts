export interface PaymentIntentParamsStaging {
  cart: { items: any[] };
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
  prepared?: boolean;
}

const API_BASE_URL = "https://api.zorgotech.com";

// export async function fetchConnectionToken(
//   locationId: number
// ): Promise<string> {
//   console.log(`[STRIPE] Fetching connection token for location: ${locationId}`);
//   try {
//     const requestBody = { locationId, schema: "staging" };
//     console.log("[STRIPE] Connection token request body:", requestBody);

//     const response = await fetch(`${API_BASE_URL}/connection-token`, {
//       method: "POST",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify(requestBody),
//     });

//     console.log(`[STRIPE] Connection token response status: ${response.status}`);

//     if (!response.ok) {
//       const errorText = await response.text();
//       console.error(`[STRIPE] Connection token fetch failed: ${response.status} - ${errorText}`);
//       throw new Error(`Failed to fetch connection token: ${response.status}`);
//     }

//     const data = await response.json();
//     console.log("[STRIPE] Connection token received successfully");
//     return data.secret;
//   } catch (error) {
//     console.error("[STRIPE] Connection token fetch error:", error);
//     throw error;
//   }
// }

// export async function createPaymentIntentStaging(
//   params: PaymentIntentParamsStaging
// ) {
//   console.log("[STRIPE] Creating payment intent with params:", {
//     locationId: params.locationId,
//     franchiseId: params.franchiseId,
//     itemCount: params.cart.items.length,
//     paymentType: params.paymentType
//   });

//   const response = await fetch(
//     `${API_BASE_URL}/api/services/create-payment-intent-staging`,
//     {
//       method: "POST",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify(params),
//     }
//   );

//   console.log(`[STRIPE] Payment intent creation response status: ${response.status}`);

//   if (!response.ok) {
//     const errorText = await response.text();
//     console.error(`[STRIPE] Payment intent creation failed: ${response.status} - ${errorText}`);
//     throw new Error(
//       `Failed to create payment intent: ${response.status} ${errorText}`
//     );
//   }

//   const data = await response.json();
//   console.log("[STRIPE] Payment intent created successfully:", {
//     id: data.paymentIntent?.id,
//     amount: data.paymentIntent?.amount,
//     currency: data.paymentIntent?.currency
//   });

//   return {
//     ...data.paymentIntent,
//     client_secret: data.clientSecret,
//   };
// }

export async function simulatePaymentSuccess(
  params: PaymentIntentParamsStaging
) {
  // Guard clauses for common validation issues
  if (!params.cart?.items?.length) {
    throw new Error("Cannot simulate payment: cart is empty");
  }
  if (!params.locationId) {
    throw new Error("Cannot simulate payment: locationId is missing");
  }
  if (!params.franchiseId) {
    throw new Error("Cannot simulate payment: franchiseId is missing");
  }

  console.log("[SIMULATE] Simulating payment success with params:", {
    locationId: params.locationId,
    franchiseId: params.franchiseId,
    itemCount: params.cart.items.length,

    paymentType: params.paymentType,
  });

  const response = await fetch(`${API_BASE_URL}/simulate-payment-success`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  console.log(
    `[SIMULATE] Payment simulation response status: ${response.status}`
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(
      `[SIMULATE] Payment simulation failed: ${response.status} - ${errorText}`
    );
    throw new Error(
      `Failed to simulate payment: ${response.status} ${errorText}`
    );
  }

  const data = await response.json();
  console.log("[SIMULATE] Payment simulation successful:", {
    success: data.success,
    orderId: data.orderId,
    totalAmount: data.totalAmount,
    message: data.message,
  });

  return data;
}

// export async function processPaymentStaging(
//   terminalMethods: { [key: string]: Function },
//   params: PaymentIntentParamsStaging
// ): Promise<PaymentResult> {
//   console.log("[STRIPE] Starting payment processing flow");
//   try {
//     // Step 1: Create payment intent
//     console.log("[STRIPE] Step 1: Creating payment intent");
//     const paymentIntentData = await createPaymentIntentStaging(params);

//     // Step 2: Retrieve payment intent
//     console.log("[STRIPE] Step 2: Retrieving payment intent with client secret");
//     const { paymentIntent, error: retrieveError } =
//       await terminalMethods.retrievePaymentIntent(
//         paymentIntentData.client_secret
//       );
//     if (retrieveError) {
//       console.error("[STRIPE] Retrieve payment intent failed:", retrieveError);
//       throw new Error(`Retrieve failed: ${retrieveError.message}`);
//     }
//     console.log("[STRIPE] Payment intent retrieved successfully:", paymentIntent?.id);

//     // Step 3: Collect payment method
//     console.log("[STRIPE] Step 3: Collecting payment method");
//     const { paymentIntent: collectedPI, error: collectError } =
//       await terminalMethods.collectPaymentMethod({ paymentIntent });
//     if (collectError) {
//       console.error("[STRIPE] Collect payment method failed:", collectError);
//       throw new Error(`Collect failed: ${collectError.message}`);
//     }
//     console.log("[STRIPE] Payment method collected successfully");

//     // Step 4: Confirm payment intent
//     console.log("[STRIPE] Step 4: Confirming payment intent");
//     const { paymentIntent: confirmedPI, error: confirmError } =
//       await terminalMethods.confirmPaymentIntent({
//         paymentIntent: collectedPI,
//       });
//     if (confirmError) {
//       console.error("[STRIPE] Confirm payment intent failed:", confirmError);
//       throw new Error(`Confirm failed: ${confirmError.message}`);
//     }

//     console.log("[STRIPE] Payment processing completed successfully:", {
//       id: confirmedPI?.id,
//       status: confirmedPI?.status,
//       amount: confirmedPI?.amount
//     });

//     return { success: true, paymentIntent: confirmedPI };
//   } catch (error) {
//     console.error("[STRIPE] Payment processing failed:", error);
//     return {
//       success: false,
//       error: error instanceof Error ? error.message : "Unknown error",
//     };
//   }
// }

export interface StripeTerminalSdk {
  initialize: () => Promise<any>;
  discoverReaders: (config: any) => Promise<any>;
  cancelDiscovering: () => Promise<any>;
  connectReader: (config: any) => Promise<any>;
  isInitialized: boolean;
}

// --- Internal guard -------------------------------------------------------------------
// Stripe SDK crashes if `discoverReaders` is invoked while a discovery session is
// already active.  We'll keep a simple module-level semaphore to ensure only one
// discovery attempt can be in flight at any time.
let discoveryInProgress = false;

// export async function connectToReader(
//   sdk: StripeTerminalSdk,
//   locationId: string,
//   dispatch: AppDispatch,
//   getState: () => RootState,
//   onReadersDiscovered?: (readers: any[]) => void
// ): Promise<any> {
//   if (Platform.OS === "web") return null;

//   const { connectedReader, sdkInitialized } = getState().sales.stripeTerminal;
//   if (connectedReader) return connectedReader;

//   // iOS (simulator or device) doesn't need explicit Bluetooth permission request –
//   // skip that step to avoid unnecessary prompts or failures.
//   if (Platform.OS === "android") {
//     const permsOk: boolean = await dispatch(
//       requestBluetoothPermissions()
//     ).unwrap();
//     if (!permsOk) {
//       dispatch(setConnectionError("BLUETOOTH_PERMISSION_DENIED"));
//       throw new Error("BLUETOOTH_PERMISSION_DENIED");
//     }
//   }

//   // Initialize the SDK **once** only if it hasn't been initialised already.
//   // According to the Stripe documentation, calling `initialize` more than once
//   // is unnecessary and can trigger repeated token requests. We therefore guard
//   // the call using the exposed `isInitialized` flag from `useStripeTerminal`.
//   if (!sdk.isInitialized) {
//     console.log("[STRIPE] Initializing Stripe Terminal SDK");
//     try {
//       const initRes = await sdk.initialize();
//       if (initRes?.error) {
//         console.error("[STRIPE] SDK initialization failed:", initRes.error);
//         throw new Error(initRes.error.message || "SDK_INIT_ERROR");
//       }
//       console.log("[STRIPE] SDK initialized successfully");

//       // Mark Redux flag if we haven't yet.
//       if (!sdkInitialized) {
//         console.log("[STRIPE] Updating Redux SDK initialized flag");
//         dispatch(setSdkInitialized(true));
//       }
//     } catch (initErr: any) {
//       console.error("[STRIPE] SDK initialization error:", initErr);
//       dispatch(setConnectionError(String(initErr?.message || initErr)));
//       throw initErr;
//     }
//   } else {
//     console.log("[STRIPE] SDK already initialized, skipping initialization");
//   }

//   // Event-driven discovery approach
//   try {
//     if (discoveryInProgress) {
//       console.warn("[STRIPE] Discovery already in progress, aborting new attempt");
//       throw new Error("READER_DISCOVERY_ALREADY_IN_PROGRESS");
//     }

//     discoveryInProgress = true;
//     console.log("[STRIPE] Discovery lock acquired");

//     console.log(
//       "[STRIPE] Starting reader discovery (bluetoothScan, simulated=true)"
//     );

//     // Use event-driven discovery with timeout instead of promise-based
//     const readers = await discoverReadersWithTimeout(sdk, {
//       discoveryMethod: "bluetoothScan",
//       simulated: true,
//     }, 10000); // 10 second timeout

//     if (!readers || readers.length === 0) {
//       console.warn("[STRIPE] No readers found during discovery");
//       throw new Error("NO_READERS_FOUND");
//     }

//     console.log(`[STRIPE] Found ${readers.length} reader(s)`);
//     console.log(
//       `[STRIPE] Attempting to connect to reader: ${readers[0]?.serialNumber || readers[0]?.id || "unknown"}`
//     );

//     // Notify callback if provided
//     if (onReadersDiscovered) {
//       onReadersDiscovered(readers);
//     }

//     const connectResult = await sdk.connectReader({
//       reader: readers[0],
//       locationId,
//     });

//     console.log("[STRIPE] connectReader result:", {
//       hasReader: !!connectResult?.reader,
//       hasError: !!connectResult?.error,
//       readerType: connectResult?.reader?.deviceType,
//       readerSerial: connectResult?.reader?.serialNumber
//     });

//     if (connectResult?.reader) {
//       dispatch(setConnectedReader?.(connectResult.reader));
//       console.log("[STRIPE] Reader connected successfully:", {
//         deviceType: connectResult.reader.deviceType,
//         serialNumber: connectResult.reader.serialNumber,
//         id: connectResult.reader.id
//       });
//       return connectResult.reader;
//     }
//     if (connectResult?.error) {
//       console.error("[STRIPE] connectReader error:", connectResult.error);
//       throw new Error(connectResult.error.message || "CONNECT_FAILED");
//     }
//   } catch (err: any) {
//     const msg = String(err?.message || err);
//     console.error("[STRIPE] connectToReader failed with error:", {
//       message: msg,
//       type: typeof err,
//       stack: err?.stack
//     });
//     dispatch(setConnectionError?.(msg));
//     throw err;
//   } finally {
//     discoveryInProgress = false;
//     console.log("[STRIPE] Discovery lock released");
//   }

//   // Fallback
//   throw new Error("CONNECT_FAILED");
// }

// // Helper function to handle event-driven discovery with timeout
// async function discoverReadersWithTimeout(
//   sdk: StripeTerminalSdk,
//   config: any,
//   timeoutMs: number
// ): Promise<any[]> {
//   return new Promise((resolve, reject) => {
//     let timeoutId: NodeJS.Timeout;
//     let discoveredReaders: any[] = [];
//     let hasResolved = false;

//     const cleanup = async () => {
//       if (timeoutId) {
//         clearTimeout(timeoutId);
//       }
//       try {
//         await sdk.cancelDiscovering();
//         console.log("[STRIPE] Discovery cancelled successfully");
//       } catch (err) {
//         console.warn("[STRIPE] Error cancelling discovery:", err);
//       }
//     };

//     const resolveWithReaders = async (readers: any[]) => {
//       if (hasResolved) return;
//       hasResolved = true;
//       await cleanup();
//       resolve(readers);
//     };

//     const rejectWithError = async (error: any) => {
//       if (hasResolved) return;
//       hasResolved = true;
//       await cleanup();
//       reject(error);
//     };

//     // Set timeout
//     timeoutId = setTimeout(() => {
//       if (discoveredReaders.length > 0) {
//         console.log("[STRIPE] Discovery timeout reached, using discovered readers");
//         resolveWithReaders(discoveredReaders);
//       } else {
//         console.log("[STRIPE] Discovery timeout reached, no readers found");
//         rejectWithError(new Error("DISCOVERY_TIMEOUT"));
//       }
//     }, timeoutMs);

//     // Start discovery (non-blocking)
//     sdk.discoverReaders(config)
//       .then((result) => {
//         console.log("[STRIPE] Discovery completed:", {
//           resultType: typeof result,
//           hasReaders: result?.readers ? result.readers.length : 'no readers property',
//           isArray: Array.isArray(result)
//         });

//         const readers = result?.readers || result || [];
//         if (readers.length > 0) {
//           discoveredReaders = readers;
//           console.log(`[STRIPE] Found ${readers.length} reader(s) via promise`);
//           resolveWithReaders(readers);
//         }
//       })
//       .catch((err) => {
//         console.error("[STRIPE] Discovery promise rejected:", err);
//         rejectWithError(err);
//       });

//     // Also handle the case where discovery might work via events
//     // Note: This is a simplified approach. In a real implementation with React hooks,
//     // you'd use the onUpdateDiscoveredReaders callback from useStripeTerminal
//     console.log("[STRIPE] Discovery started, waiting for results...");
//   });
// }
