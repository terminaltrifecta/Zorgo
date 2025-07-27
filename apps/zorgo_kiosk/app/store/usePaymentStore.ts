import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import { useAppStore } from "./useAppStore";
import type { Order } from "../interfaces";
import type {
  Reader,
  PaymentIntent,
  DiscoverReadersParams,
  ConnectBluetoothReaderParams,
  CollectPaymentMethodParams,
  ConfirmPaymentMethodParams,
} from "@stripe/stripe-terminal-react-native";

// Environment constants
const CONNECTION_TOKEN_URL = "http://localhost:4000/connection-token";
const PAYMENT_INTENT_URL = "http://localhost:4000/create-payment-intent";

interface PaymentState {
  // Core settings
  isSimulated: boolean;

  // State management
  initializationStage: "idle" | "initializing" | "ready" | "error";
  connectionStage:
    | "idle"
    | "discovering"
    | "connecting"
    | "connected"
    | "error";
  paymentStatus:
    | "idle"
    | "creating"
    | "collecting"
    | "processing"
    | "success"
    | "failure";

  // Data
  connectedReader: Reader.Type | null;
  discoveredReaders: Reader.Type[];
  currentPaymentIntent: PaymentIntent.Type | null;
  paymentError: string | null;
  connectionError: string | null;
  lastTransactionId: string | null;

  // Enhanced error handling
  lastError: {
    type: "connection" | "payment" | "initialization" | "network" | "permission";
    message: string;
    code?: string;
    retryable: boolean;
  } | null;

  // Connection health monitoring
  connectionHealthTimer: NodeJS.Timeout | null;
  lastConnectionCheck: number | null;
  reconnectAttempts: number;
  maxReconnectAttempts: number;

  // Actions
  initializeStripeTerminalHook: (
    terminal: ReturnType<typeof useStripeTerminal>
  ) => void;
  initializeStripeTerminal: () => Promise<void>;
  discoverReaders: () => Promise<void>;
  connectToReader: (reader?: Reader.Type) => Promise<void>;
  createAndProcessPayment: (order: Order) => Promise<void>;
  simulatePaymentSuccess: () => Promise<void>;
  simulatePaymentFailure: () => Promise<void>;
  clearPaymentState: () => void;
  clearErrors: () => void;

  // Connection health methods
  startConnectionHealthMonitoring: () => void;
  stopConnectionHealthMonitoring: () => void;
  attemptReconnection: () => Promise<void>;

  // Helpers
  isReaderConnected: () => boolean;
  canStartPayment: () => boolean;
}

const initialState = {
  isSimulated: true, // Change this to false for real mode
  initializationStage: "idle" as const,
  connectionStage: "idle" as const,
  paymentStatus: "idle" as const,
  connectedReader: null,
  discoveredReaders: [],
  currentPaymentIntent: null,
  paymentError: null,
  connectionError: null,
  lastTransactionId: null,
  lastError: null,

  // Connection health monitoring
  connectionHealthTimer: null,
  lastConnectionCheck: null,
  reconnectAttempts: 0,
  maxReconnectAttempts: 3,
};

// Global reference to Stripe Terminal hook for use in store
let stripeTerminalHook: ReturnType<typeof useStripeTerminal> | null = null;

// Token provider function
const tokenProvider = async (): Promise<string> => {
  try {
    const response = await fetch(CONNECTION_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locationId: "1",
        schema: "staging",
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch connection token: ${response.status}`);
    }

    const data = await response.json();
    if (!data.secret) {
      throw new Error("No connection token received from server");
    }

    return data.secret;
  } catch (error) {
    console.error("[PAYMENT] Connection token fetch failed:", error);
    throw error;
  }
};

// Helper function to create structured errors
const createStructuredError = (
  type: "connection" | "payment" | "initialization" | "network" | "permission",
  message: string,
  error?: any
) => {
  const retryableErrors = ["network", "connection", "permission"];
  const code = error?.code || error?.type || "unknown";

  return {
    type,
    message,
    code,
    retryable: retryableErrors.includes(type),
  };
};

// Helper function to check payment permissions - ALWAYS REQUIRED
const checkPaymentPermissionsGuard = async (): Promise<boolean> => {
  try {
    const canProceed = await useAppStore.getState().checkPaymentPermissionsStatus();
    if (!canProceed) {
      console.log("[PAYMENT] Location permission not granted, requesting...");
      return await useAppStore.getState().requestPaymentPermissionsIfNeeded();
    }
    return true;
  } catch (error: any) {
    console.error("[PAYMENT] Permission check failed:", error);
    usePaymentStore.setState({
      initializationStage: "error",
      connectionStage: "error", 
      connectionError: error.message || "Failed to check permissions",
      lastError: {
        type: "permission",
        message: error.message || "Failed to check payment permissions",
        retryable: true
      }
    });
    return false;
  }
};

export const usePaymentStore = create<PaymentState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      initializeStripeTerminalHook: (terminal) => {
        // Set the global reference
        stripeTerminalHook = terminal;
        console.log("[PAYMENT] Stripe Terminal hook initialized in store");

        // Note: Terminal callbacks are set up in the payment screen where useStripeTerminal is called
        // This action just stores the terminal reference for use in other store methods
      },

      initializeStripeTerminal: async () => {
        const { initializationStage } = get();

        if (
          initializationStage === "initializing" ||
          initializationStage === "ready"
        ) {
          console.log(
            "[PAYMENT] Stripe Terminal already initialized or initializing"
          );
          return;
        }

        // MANDATORY PERMISSION CHECK - DO NOT PROCEED WITHOUT PERMISSIONS
        console.log("[PAYMENT] Checking permissions before terminal initialization...");
        const hasPermissions = await checkPaymentPermissionsGuard();
        if (!hasPermissions) {
          console.log("[PAYMENT] BLOCKING terminal initialization - permissions denied");
          throw new Error("Location permission is required to initialize payment terminal");
        }

        set({ initializationStage: "initializing", connectionError: null });

        try {
          console.log("[PAYMENT] Starting Stripe Terminal initialization...");

          if (!stripeTerminalHook) {
            throw new Error(
              "Stripe Terminal hook not available. Ensure StripeTerminalProvider is configured."
            );
          }

          const result = await stripeTerminalHook.initialize();

          if (result.error) {
            throw new Error(result.error.message || "Initialization failed");
          }

          set({ initializationStage: "ready" });
          console.log(
            "[PAYMENT] Stripe Terminal initialized successfully - ready for operations"
          );
          console.log(
            "[PAYMENT] Call discoverReaders() to start looking for payment readers"
          );
        } catch (error: any) {
          console.error("[PAYMENT] Terminal initialization failed:", error);
          const structuredError = createStructuredError(
            "initialization",
            error.message,
            error
          );
          set({
            initializationStage: "error",
            connectionError: error.message,
            lastError: structuredError,
          });
          throw error;
        }
      },

      discoverReaders: async () => {
        const { isSimulated, connectionStage } = get();

        if (connectionStage === "discovering") {
          console.log("[PAYMENT] Reader discovery already in progress");
          return;
        }

        if (!stripeTerminalHook) {
          throw new Error("Stripe Terminal hook not available");
        }

        // Check permissions before discovering readers (only for real mode)
        if (!isSimulated) {
          console.log("[PAYMENT] Checking permissions before reader discovery...");
          const hasPermissions = await checkPaymentPermissionsGuard();
          if (!hasPermissions) {
            const permissionError = createStructuredError(
              "permission",
              "Location permission is required to discover Bluetooth payment readers",
            );
            set({
              connectionStage: "error",
              connectionError: "Location permission required for Bluetooth scanning",
              lastError: permissionError,
            });
            throw new Error("Location permission required for Bluetooth scanning");
          }
          console.log("[PAYMENT] Permissions granted, proceeding with discovery");
        }

        set({ connectionStage: "discovering", connectionError: null });

        try {
          console.log(
            `[PAYMENT] Discovering readers (simulated: ${isSimulated})...`
          );

          const discoverParams: DiscoverReadersParams = {
            discoveryMethod: "bluetoothScan",
            simulated: isSimulated,
            timeout: 30000,
          };

          const result =
            await stripeTerminalHook.discoverReaders(discoverParams);

          if (result.error) {
            throw new Error(result.error.message || "Reader discovery failed");
          }

          // discoveredReaders will be updated via callback
          set({ connectionStage: "idle" });
          console.log("[PAYMENT] Reader discovery completed");
        } catch (error: any) {
          console.error("[PAYMENT] Reader discovery failed:", error);
          const structuredError = createStructuredError(
            "connection",
            error.message,
            error
          );
          set({
            connectionStage: "error",
            connectionError: error.message,
            lastError: structuredError,
          });
          throw error;
        }
      },

      connectToReader: async (reader) => {
        const { discoveredReaders, isSimulated } = get();

        if (!stripeTerminalHook) {
          throw new Error("Stripe Terminal hook not available");
        }

        // MANDATORY PERMISSION CHECK - ALWAYS REQUIRED (even for simulated mode on real devices)
        console.log("[PAYMENT] MANDATORY permission check before reader connection...");
        const hasPermissions = await checkPaymentPermissionsGuard();
        if (!hasPermissions) {
          console.log("[PAYMENT] BLOCKING reader connection - permissions denied");
          throw new Error("Location permission is required to connect to Bluetooth payment readers");
        }
        console.log("[PAYMENT] Permissions verified, proceeding with connection");

        const targetReader = reader || discoveredReaders[0];
        if (!targetReader) {
          throw new Error("No reader available to connect to");
        }

        set({ connectionStage: "connecting", connectionError: null });

        try {
          console.log(
            `[PAYMENT] Connecting to reader: ${targetReader.label || targetReader.serialNumber} (simulated: ${isSimulated})`
          );

          const connectParams: ConnectBluetoothReaderParams = {
            reader: targetReader,
            locationId: "1", // Should come from app store
            // Don't use autoReconnect for simulated readers as it may cause crashes
            autoReconnectOnUnexpectedDisconnect: !targetReader.simulated,
          };

          const result = await stripeTerminalHook.connectReader(
            connectParams,
            "bluetoothScan"
          );

          if (result.error) {
            throw new Error(result.error.message || "Reader connection failed");
          }

          set({
            connectedReader: result.reader,
            connectionStage: "connected",
            connectionError: null,
            reconnectAttempts: 0, // Reset reconnection attempts on successful connection
          });

          console.log(
            `[PAYMENT] Successfully connected to ${targetReader.simulated ? "simulated" : "real"} reader`
          );

          // Only start health monitoring for real readers
          if (!targetReader.simulated) {
            get().startConnectionHealthMonitoring();
          }
        } catch (error: any) {
          console.error("[PAYMENT] Reader connection failed:", error);
          set({
            connectionStage: "error",
            connectionError: error.message,
          });
          throw error;
        }
      },

      createAndProcessPayment: async (order: Order) => {
        const { isSimulated, connectedReader } = get();

        if (!connectedReader) {
          throw new Error("No reader connected");
        }

        if (!stripeTerminalHook) {
          throw new Error("Stripe Terminal hook not available");
        }

        try {
          set({ paymentStatus: "creating", paymentError: null });

          console.log("[PAYMENT] Creating payment intent...");

          // Create payment intent on backend
          const paymentResponse = await fetch(PAYMENT_INTENT_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              order: order,
            }),
          });

          if (!paymentResponse.ok) {
            throw new Error(
              `Payment intent creation failed: ${paymentResponse.status}`
            );
          }

          const paymentData = await paymentResponse.json();

          // Retrieve the payment intent with the SDK
          const retrieveResult = await stripeTerminalHook.retrievePaymentIntent(
            paymentData.clientSecret
          );

          if (retrieveResult.error) {
            throw new Error(
              retrieveResult.error.message ||
                "Failed to retrieve payment intent"
            );
          }

          const paymentIntent = retrieveResult.paymentIntent;

          set({
            currentPaymentIntent: paymentIntent,
            paymentStatus: "collecting",
          });

          console.log(
            "[PAYMENT] Payment intent created, collecting payment method..."
          );

          if (isSimulated) {
            // In simulation mode, wait for manual trigger
            console.log(
              "[PAYMENT] Simulation mode - waiting for manual completion"
            );
            return;
          }

          // In real mode, collect payment method
          const collectParams: CollectPaymentMethodParams = {
            paymentIntent: paymentIntent,
          };

          const collectResult =
            await stripeTerminalHook.collectPaymentMethod(collectParams);

          if (collectResult.error) {
            throw new Error(
              collectResult.error.message || "Payment collection failed"
            );
          }

          set({ paymentStatus: "processing" });

          // Confirm the payment intent
          const confirmParams: ConfirmPaymentMethodParams = {
            paymentIntent: collectResult.paymentIntent,
          };

          const confirmResult =
            await stripeTerminalHook.confirmPaymentIntent(confirmParams);

          if (confirmResult.error) {
            throw new Error(
              confirmResult.error.message || "Payment confirmation failed"
            );
          }

          const transactionId = confirmResult.paymentIntent.id;

          set({
            paymentStatus: "success",
            lastTransactionId: transactionId,
          });

          console.log("[PAYMENT] Payment processed successfully");
        } catch (error: any) {
          console.error("[PAYMENT] Payment processing failed:", error);
          set({
            paymentStatus: "failure",
            paymentError: error.message,
          });
          throw error;
        }
      },

      simulatePaymentSuccess: async () => {
        const { isSimulated, currentPaymentIntent } = get();

        if (!isSimulated) {
          throw new Error("Simulation only available in simulated mode");
        }

        if (!currentPaymentIntent) {
          throw new Error("No payment intent to simulate");
        }

        if (!stripeTerminalHook) {
          throw new Error("Stripe Terminal hook not available");
        }

        try {
          set({ paymentStatus: "processing" });

          console.log("[PAYMENT] Simulating successful payment...");

          // Set simulated card for success
          await stripeTerminalHook.setSimulatedCard("4242424242424242");

          // Collect payment method
          const collectParams: CollectPaymentMethodParams = {
            paymentIntent: currentPaymentIntent,
          };

          const collectResult =
            await stripeTerminalHook.collectPaymentMethod(collectParams);

          if (collectResult.error) {
            throw new Error(
              collectResult.error.message || "Simulated collection failed"
            );
          }

          // Confirm payment intent
          const confirmParams: ConfirmPaymentMethodParams = {
            paymentIntent: collectResult.paymentIntent,
          };

          const confirmResult =
            await stripeTerminalHook.confirmPaymentIntent(confirmParams);

          if (confirmResult.error) {
            throw new Error(
              confirmResult.error.message || "Simulated confirmation failed"
            );
          }

          const transactionId = `sim_${confirmResult.paymentIntent.id}`;

          set({
            paymentStatus: "success",
            lastTransactionId: transactionId,
          });

          console.log("[PAYMENT] Payment simulation completed successfully");
        } catch (error: any) {
          console.error("[PAYMENT] Payment simulation failed:", error);
          set({
            paymentStatus: "failure",
            paymentError: error.message,
          });
          throw error;
        }
      },

      simulatePaymentFailure: async () => {
        const { isSimulated } = get();

        if (!isSimulated) {
          throw new Error("Simulation only available in simulated mode");
        }

        if (!stripeTerminalHook) {
          throw new Error("Stripe Terminal hook not available");
        }

        try {
          set({ paymentStatus: "processing" });

          console.log("[PAYMENT] Simulating payment failure...");

          // Set simulated card for failure
          await stripeTerminalHook.setSimulatedCard("4000000000000002");

          // Simulate processing delay
          await new Promise((resolve) => setTimeout(resolve, 1500));

          set({
            paymentStatus: "failure",
            paymentError: "Simulated payment failure",
          });

          console.log("[PAYMENT] Payment failure simulated");
        } catch (error: any) {
          console.error("[PAYMENT] Payment simulation error:", error);
          set({
            paymentStatus: "failure",
            paymentError: error.message,
          });
        }
      },

      clearPaymentState: () => {
        set({
          currentPaymentIntent: null,
          paymentStatus: "idle",
          paymentError: null,
          lastTransactionId: null,
          lastError: null,
        });
        console.log("[PAYMENT] Payment state cleared");
      },

      clearErrors: () => {
        set({
          paymentError: null,
          connectionError: null,
          lastError: null,
        });
        console.log("[PAYMENT] Errors cleared");
      },

      // Connection health monitoring methods
      startConnectionHealthMonitoring: () => {
        const { connectionHealthTimer } = get();

        // Clear existing timer
        if (connectionHealthTimer) {
          clearInterval(connectionHealthTimer);
        }

        // Start health check every 30 seconds
        const timer = setInterval(async () => {
          const { connectedReader, connectionStage } = get();

          if (connectedReader && connectionStage === "connected") {
            try {
              // Simple health check - just verify we can access the terminal
              if (stripeTerminalHook) {
                set({ lastConnectionCheck: Date.now() });
                console.log("[PAYMENT] Connection health check passed");
              }
            } catch (error: any) {
              console.error("[PAYMENT] Connection health check failed:", error);
              get().attemptReconnection();
            }
          }
        }, 30000);

        set({ connectionHealthTimer: timer });
        console.log("[PAYMENT] Connection health monitoring started");
      },

      stopConnectionHealthMonitoring: () => {
        const { connectionHealthTimer } = get();
        if (connectionHealthTimer) {
          clearInterval(connectionHealthTimer);
          set({ connectionHealthTimer: null });
          console.log("[PAYMENT] Connection health monitoring stopped");
        }
      },

      attemptReconnection: async () => {
        const { reconnectAttempts, maxReconnectAttempts, discoveredReaders } =
          get();

        if (reconnectAttempts >= maxReconnectAttempts) {
          console.log("[PAYMENT] Max reconnection attempts reached");
          set({
            connectionStage: "error",
            connectionError:
              "Connection lost and max reconnection attempts reached",
          });
          return;
        }

        set({ reconnectAttempts: reconnectAttempts + 1 });
        console.log(
          `[PAYMENT] Attempting reconnection ${reconnectAttempts + 1}/${maxReconnectAttempts}`
        );

        try {
          // Try to reconnect to the last known reader
          if (discoveredReaders.length > 0) {
            await get().connectToReader(discoveredReaders[0]);
          } else {
            // Rediscover readers if none available
            await get().discoverReaders();
          }
        } catch (error: any) {
          console.error("[PAYMENT] Reconnection attempt failed:", error);

          // Wait before next attempt
          setTimeout(() => {
            get().attemptReconnection();
          }, 5000);
        }
      },

      // Helper functions
      isReaderConnected: () => {
        const { connectedReader, connectionStage } = get();
        return !!connectedReader && connectionStage === "connected";
      },

      canStartPayment: () => {
        const { initializationStage, connectedReader, paymentStatus } = get();
        return (
          initializationStage === "ready" &&
          !!connectedReader &&
          paymentStatus === "idle"
        );
      },
    }),
    {
      name: "payment-store",
    }
  )
);

// Note: useInitializePaymentStore hook has been removed and integrated into the payment screen
// The Stripe Terminal initialization is now handled directly in the component with callbacks

// Export token provider for app root
export { tokenProvider };
