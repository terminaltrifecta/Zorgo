import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type {
  Reader,
  PaymentIntent,
} from "@stripe/stripe-terminal-react-native";

// Environment constants
const BASE_URL = "https://railway.zorgotech.com";
const CONNECTION_TOKEN_URL = `${BASE_URL}/connection-token`;

interface PaymentState {
  // Core settings
  isSimulated: boolean;

  // SDK State (no terminal instance stored here!)
  sdkInitialized: boolean;
  initializationError: string | null;
  
  // Flow control
  isPaymentInProgress: boolean;
  lastPermissionCheck: number | null;

  // Simplified state machine
  flowStage: 
    | "idle"
    | "initializing"
    | "requesting_permissions"
    | "discovering_readers"
    | "connecting_reader"
    | "ready"
    | "creating_payment"
    | "collecting_payment"
    | "processing_payment"
    | "success"
    | "error";

  // Data
  discoveredReaders: Reader.Type[];
  connectedReader: Reader.Type | null;
  currentPaymentIntent: PaymentIntent.Type | null;
  lastTransactionId: string | null;
  error: string | null;

  // Actions
  markSDKInitialized: () => void;
  setFlowStage: (stage: PaymentState["flowStage"]) => void;
  setPaymentInProgress: (inProgress: boolean) => void;
  markPermissionChecked: () => void;
  shouldCheckPermissions: () => boolean;
  setError: (error: string | null) => void;
  setDiscoveredReaders: (readers: Reader.Type[]) => void;
  setConnectedReader: (reader: Reader.Type | null) => void;
  setCurrentPaymentIntent: (paymentIntent: PaymentIntent.Type | null) => void;
  setLastTransactionId: (transactionId: string | null) => void;
  connectToReader: (reader: Reader.Type) => void;
  
  // Cleanup Actions
  clearPaymentState: () => void; // Clear payment-specific state, preserve reader
  resetForRetry: () => void; // Reset flow stage and errors, keep reader connected
  cancelPayment: () => void; // Full cleanup when actually canceling
  softReset: () => void; // Legacy - will be replaced
  hardReset: () => void; // Full reset including SDK state
}

const initialState = {
  isSimulated: true, // Change this to false for real mode
  sdkInitialized: false,
  initializationError: null,
  isPaymentInProgress: false,
  lastPermissionCheck: null,
  flowStage: "idle" as const,
  connectedReader: null,
  discoveredReaders: [],
  currentPaymentIntent: null,
  lastTransactionId: null,
  error: null,
};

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

export const usePaymentStore = create<PaymentState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // Mark SDK as initialized (called by TerminalProvider)
      markSDKInitialized: () => {
        console.log("[STORE] SDK marked as initialized");
        set({ sdkInitialized: true, flowStage: "idle" });
      },

      // UI Actions
      setFlowStage: (stage) => {
        const inProgress = !["idle", "success", "error"].includes(stage);
        set({ flowStage: stage, isPaymentInProgress: inProgress });
      },

      setPaymentInProgress: (inProgress) => {
        set({ isPaymentInProgress: inProgress });
      },

      markPermissionChecked: () => {
        set({ lastPermissionCheck: Date.now() });
      },

      shouldCheckPermissions: () => {
        const { lastPermissionCheck } = get();
        if (!lastPermissionCheck) return true;
        
        const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds
        return Date.now() - lastPermissionCheck > fiveMinutes;
      },

      setError: (error) => {
        set({ error, flowStage: error ? "error" : "idle" });
      },

      setDiscoveredReaders: (readers) => {
        set({ discoveredReaders: readers });
        
        // Auto-select first reader if discovering
        const { flowStage } = get();
        if (flowStage === "discovering_readers" && readers.length > 0) {
          console.log("[STORE] First reader found, will connect");
          // Connection will be handled by PaymentScreen
        }
      },

      setConnectedReader: (reader) => {
        set({ connectedReader: reader });
        if (reader) {
          set({ flowStage: "ready" });
        }
      },

      setCurrentPaymentIntent: (paymentIntent) => {
        set({ currentPaymentIntent: paymentIntent });
      },

      setLastTransactionId: (transactionId) => {
        set({ lastTransactionId: transactionId });
      },

      connectToReader: (reader) => {
        console.log("[STORE] Reader selected for connection:", reader.label);
        // Actual connection will be handled by PaymentScreen with terminal instance
      },

      // Reset Actions
      clearPaymentState: () => {
        // Clear only payment-specific state, preserve reader connections
        set({
          currentPaymentIntent: null,
          lastTransactionId: null,
          error: null,
          flowStage: "idle"
        });
        console.log("[STORE] Payment state cleared (preserving reader connection)");
      },

      resetForRetry: () => {
        // Reset for retry but keep reader connected
        const { connectedReader } = get();
        set({
          error: null,
          flowStage: connectedReader ? "ready" : "idle",
          currentPaymentIntent: null,
          lastTransactionId: null,
        });
        console.log("[STORE] Reset for retry (keeping reader connection)");
      },

      cancelPayment: () => {
        // Full cleanup only when actually canceling payment flow
        const { sdkInitialized } = get();
        set({
          ...initialState,
          sdkInitialized,
          flowStage: "idle"
        });
        console.log("[STORE] Payment canceled (full cleanup)");
      },

      softReset: () => {
        // Legacy method - kept for backwards compatibility
        const { sdkInitialized } = get();
        set({
          ...initialState,
          sdkInitialized,
          flowStage: "idle"
        });
        console.log("[STORE] Soft reset (keeping SDK initialized)");
      },

      hardReset: () => {
        // Full reset including SDK state
        set(initialState);
        console.log("[STORE] Hard reset (clearing everything)");
      },
    }),
    { name: "payment-store" }
  )
);

// Export token provider for app root
export { tokenProvider };