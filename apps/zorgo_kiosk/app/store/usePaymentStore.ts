import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type {
  Reader,
  PaymentIntent,
} from "@stripe/stripe-terminal-react-native";
import { config } from '../config/environment';

// Environment constants
const BASE_URL = config.PUBLIC_PAYMENT_BASE_URL;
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
  clearPaymentState: () => void;
  resetForRetry: () => void;
  cancelPayment: () => void;
  softReset: () => void;
  hardReset: () => void;
}

const initialState = {
  isSimulated: false,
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
    throw error;
  }
};

export const usePaymentStore = create<PaymentState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      markSDKInitialized: () => {
        set({ sdkInitialized: true, flowStage: "idle" });
      },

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
        
        const fiveMinutes = 5 * 60 * 1000;
        return Date.now() - lastPermissionCheck > fiveMinutes;
      },

      setError: (error) => {
        set({ error, flowStage: error ? "error" : "idle" });
      },

      setDiscoveredReaders: (readers) => {
        set({ discoveredReaders: readers });
        
        const { flowStage } = get();
        if (flowStage === "discovering_readers" && readers.length > 0) {
          console.log("[STORE] First reader found, will connect");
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
      },

      clearPaymentState: () => {
        set({
          currentPaymentIntent: null,
          lastTransactionId: null,
          error: null,
          flowStage: "idle"
        });
      },

      resetForRetry: () => {
        const { connectedReader } = get();
        set({
          error: null,
          flowStage: connectedReader ? "ready" : "idle",
          currentPaymentIntent: null,
          lastTransactionId: null,
        });
      },

      cancelPayment: () => {
        const { sdkInitialized } = get();
        set({
          ...initialState,
          sdkInitialized,
          flowStage: "idle"
        });
      },

      softReset: () => {
        const { sdkInitialized } = get();
        set({
          ...initialState,
          sdkInitialized,
          flowStage: "idle"
        });
      },

      hardReset: () => {
        set(initialState);
      },
    }),
    { name: "payment-store" }
  )
);

export { tokenProvider };