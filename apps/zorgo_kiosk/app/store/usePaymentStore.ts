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
  setError: (error: string | null) => void;
  setDiscoveredReaders: (readers: Reader.Type[]) => void;
  setConnectedReader: (reader: Reader.Type | null) => void;
  setCurrentPaymentIntent: (paymentIntent: PaymentIntent.Type | null) => void;
  setLastTransactionId: (transactionId: string | null) => void;
  connectToReader: (reader: Reader.Type) => void;
  
  // Cleanup Actions
  softReset: () => void; // Reset everything except SDK initialization
  hardReset: () => void; // Full reset including SDK state
}

const initialState = {
  isSimulated: true, // Change this to false for real mode
  sdkInitialized: false,
  initializationError: null,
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
        set({ flowStage: stage });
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
      softReset: () => {
        // Reset everything except SDK initialization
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