import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type {
  Reader,
  PaymentIntent,
} from "@stripe/stripe-terminal-react-native";
import { cashDrawerService, CashDrawerInfo } from "../services/cashDrawerService";

// Environment constants
const BASE_URL = __DEV__ 
  ? "http://localhost:3000/api"
  : "https://api.zorgotech.com";
const CONNECTION_TOKEN_URL = `${BASE_URL}/connection-token`;

// Payment method types
export type PaymentMethodType = "card" | "cash" | "split";

// Split payment details
export interface SplitPaymentDetails {
  cashAmount: number;
  cardAmount: number;
  totalAmount: number;
}

// Cash drawer status
export interface CashDrawerStatus {
  isOpen: boolean;
  isConnected: boolean;
  lastOperationTime: number | null;
  error: string | null;
  connectedDrawer: CashDrawerInfo | null;
}

interface PaymentState {
  // Core settings
  isSimulated: boolean;

  // SDK State
  sdkInitialized: boolean;
  initializationError: string | null;
  
  // Flow control
  isPaymentInProgress: boolean;
  lastPermissionCheck: number | null;

  // Payment flow stage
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

  // Stripe Terminal data
  discoveredReaders: Reader.Type[];
  connectedReader: Reader.Type | null;
  currentPaymentIntent: PaymentIntent.Type | null;
  lastTransactionId: string | null;
  error: string | null;

  // Payment method selection
  selectedPaymentMethod: PaymentMethodType;
  splitPaymentDetails: SplitPaymentDetails | null;

  // Cash drawer integration
  cashDrawerStatus: CashDrawerStatus;

  // Receipt printing options
  printOptions: {
    printBillReceipt: boolean;
    printKitchenReceipt: boolean;
  };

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
  
  // Payment method actions
  setSelectedPaymentMethod: (method: PaymentMethodType) => void;
  setSplitPaymentDetails: (details: SplitPaymentDetails | null) => void;
  
  // Cash drawer actions
  setCashDrawerStatus: (status: Partial<CashDrawerStatus>) => void;
  initializeCashDrawer: () => Promise<boolean>;
  openCashDrawer: () => Promise<boolean>;
  
  // Receipt printing actions
  setPrintOptions: (options: Partial<PaymentState["printOptions"]>) => void;
  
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
  
  // Payment method defaults
  selectedPaymentMethod: "card" as const,
  splitPaymentDetails: null,
  
  // Cash drawer defaults
  cashDrawerStatus: {
    isOpen: false,
    isConnected: false,
    lastOperationTime: null,
    error: null,
    connectedDrawer: null,
  },
  
  // Receipt printing defaults
  printOptions: {
    printBillReceipt: true,
    printKitchenReceipt: false, // Default to false to not interfere with existing kitchen workflows
  },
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
          console.log("[POS_PAYMENT_STORE] First reader found, will connect");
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
        console.log("[POS_PAYMENT_STORE] Reader selected for connection:", reader.label);
      },

      // Payment method actions
      setSelectedPaymentMethod: (method) => {
        set({ selectedPaymentMethod: method });
        
        // Reset split details when not using split payment
        if (method !== "split") {
          set({ splitPaymentDetails: null });
        }
      },

      setSplitPaymentDetails: (details) => {
        set({ splitPaymentDetails: details });
      },

      // Cash drawer actions
      setCashDrawerStatus: (status) => {
        set((state) => ({
          cashDrawerStatus: { ...state.cashDrawerStatus, ...status }
        }));
      },

      initializeCashDrawer: async () => {
        try {
          console.log("[POS_PAYMENT_STORE] Initializing cash drawer...");
          
          if (!cashDrawerService.isAvailable()) {
            console.warn("[POS_PAYMENT_STORE] Cash drawer service not available");
            return false;
          }

          const connectedDrawer = await cashDrawerService.discoverAndConnect();
          
          if (connectedDrawer) {
            set((state) => ({
              cashDrawerStatus: {
                ...state.cashDrawerStatus,
                isConnected: true,
                connectedDrawer: connectedDrawer,
                error: null
              }
            }));
            
            console.log("[POS_PAYMENT_STORE] Cash drawer initialized:", connectedDrawer.deviceName);
            return true;
          } else {
            console.warn("[POS_PAYMENT_STORE] No cash drawer found");
            return false;
          }
        } catch (error: any) {
          console.error("[POS_PAYMENT_STORE] Cash drawer initialization failed:", error);
          set((state) => ({
            cashDrawerStatus: {
              ...state.cashDrawerStatus,
              error: error.message || "Failed to initialize cash drawer"
            }
          }));
          return false;
        }
      },

      openCashDrawer: async () => {
        try {
          const { cashDrawerStatus } = get();
          
          set((state) => ({
            cashDrawerStatus: { ...state.cashDrawerStatus, error: null }
          }));

          if (!cashDrawerService.isAvailable()) {
            console.warn("[POS_PAYMENT_STORE] Cash drawer service not available");
            return false;
          }

          if (!cashDrawerStatus.connectedDrawer) {
            // Try to initialize first
            const initialized = await get().initializeCashDrawer();
            if (!initialized) {
              throw new Error("No cash drawer connected");
            }
          }

          const updatedStatus = get().cashDrawerStatus;
          if (!updatedStatus.connectedDrawer) {
            throw new Error("No cash drawer connected after initialization");
          }

          console.log("[POS_PAYMENT_STORE] Opening cash drawer:", updatedStatus.connectedDrawer.deviceName);
          
          const success = await cashDrawerService.openCashDrawer(updatedStatus.connectedDrawer.deviceName);
          
          if (success) {
            set((state) => ({
              cashDrawerStatus: {
                ...state.cashDrawerStatus,
                isOpen: true,
                lastOperationTime: Date.now()
              }
            }));
          }

          return success;
        } catch (error: any) {
          console.error("[POS_PAYMENT_STORE] Cash drawer open failed:", error);
          set((state) => ({
            cashDrawerStatus: {
              ...state.cashDrawerStatus,
              error: error.message || "Failed to open cash drawer"
            }
          }));
          return false;
        }
      },

      // Receipt printing actions
      setPrintOptions: (options) => {
        set((state) => ({
          printOptions: { ...state.printOptions, ...options }
        }));
      },

      clearPaymentState: () => {
        set({
          currentPaymentIntent: null,
          lastTransactionId: null,
          error: null,
          flowStage: "idle",
          splitPaymentDetails: null
        });
      },

      resetForRetry: () => {
        const { connectedReader } = get();
        set({
          error: null,
          flowStage: connectedReader ? "ready" : "idle",
          currentPaymentIntent: null,
          lastTransactionId: null,
          splitPaymentDetails: null,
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
    { name: "pos-payment-store" }
  )
);

export { tokenProvider };