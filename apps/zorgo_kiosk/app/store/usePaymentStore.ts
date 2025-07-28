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

  // Initialization tracking
  initializationAttempts: number;
  isTerminalInitialized: boolean;

  // Data
  discoveredReaders: Reader.Type[];
  connectedReader: Reader.Type | null;
  currentPaymentIntent: PaymentIntent.Type | null;
  lastTransactionId: string | null;
  error: string | null;

  // Actions
  setFlowStage: (stage: PaymentState["flowStage"]) => void;
  setError: (error: string | null) => void;
  setDiscoveredReaders: (readers: Reader.Type[]) => void;
  setConnectedReader: (reader: Reader.Type | null) => void;
  setCurrentPaymentIntent: (paymentIntent: PaymentIntent.Type | null) => void;
  setLastTransactionId: (transactionId: string | null) => void;
  reset: () => void;
}

const initialState = {
  isSimulated: true, // Change this to false for real mode
  flowStage: "idle" as const,
  initializationAttempts: 0,
  isTerminalInitialized: false,
  connectedReader: null,
  discoveredReaders: [],
  currentPaymentIntent: null,
  lastTransactionId: null,
  error: null,
};

// Note: Stripe Terminal SDK operations are now handled in the component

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

// Payment processing logic moved to component


export const usePaymentStore = create<PaymentState>()(
  devtools(
    (set) => ({
      ...initialState,

      setFlowStage: (stage) => {
        set({ flowStage: stage });
      },

      setError: (error) => {
        set({ error, flowStage: error ? "error" : "idle" });
      },

      setDiscoveredReaders: (readers) => {
        set({ discoveredReaders: readers });
      },

      setConnectedReader: (reader) => {
        set({ connectedReader: reader });
      },

      setCurrentPaymentIntent: (paymentIntent) => {
        set({ currentPaymentIntent: paymentIntent });
      },

      setLastTransactionId: (transactionId) => {
        set({ lastTransactionId: transactionId });
      },

      reset: () => {
        set({ ...initialState });
        console.log("[PAYMENT] Store reset");
      },
    }),
    { name: "payment-store" }
  )
);

// Note: useInitializePaymentStore hook has been removed and integrated into the payment screen
// The Stripe Terminal initialization is now handled directly in the component with callbacks

// Export token provider for app root
export { tokenProvider };
