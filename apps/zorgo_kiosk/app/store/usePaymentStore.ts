import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { PaymentIntentParams } from '../lib/schemas/payment';

interface StripeTerminalState {
  connectedReader: any | null;
  sdkInitialized: boolean;
  lastConnectionError: string | null;
  paymentIntentReady: boolean;
  currentPaymentIntent: any | null;
  connectionStage: 'idle' | 'discovering' | 'connecting' | 'connected' | 'error';
  lastKnownReaderSerial: string | null;
  preferredReaderId: string | null;
  connectionAttempts: number;
  lastSuccessfulConnection: number | null;
  simulationMode: boolean;
}

interface PaymentState extends StripeTerminalState {
  // Payment processing state
  isProcessing: boolean;
  lastTransactionId: string | null;
  
  // Actions
  setConnectedReader: (reader: any) => void;
  clearConnectedReader: () => void;
  setSdkInitialized: (initialized: boolean) => void;
  setConnectionError: (error: string) => void;
  setConnectionStage: (stage: 'idle' | 'discovering' | 'connecting' | 'connected' | 'error') => void;
  setPaymentIntentReady: (ready: boolean) => void;
  setCurrentPaymentIntent: (intent: any) => void;
  setPreferredReader: (serialNumber: string, id: string) => void;
  incrementConnectionAttempts: () => void;
  resetConnectionAttempts: () => void;
  setSimulationMode: (enabled: boolean) => void;
  setIsProcessing: (processing: boolean) => void;
  clearPaymentState: () => void;
  
  // Async actions
  createPaymentIntent: (params: PaymentIntentParams) => Promise<any>;
  simulatePaymentSuccess: (params: PaymentIntentParams) => Promise<any>;
  processPayment: (amount: number) => Promise<{ success: boolean; transactionId?: string; error?: string }>;
  
  // Helper functions
  isReaderConnected: () => boolean;
  shouldUseSimulation: () => boolean;
}

const initialState: StripeTerminalState = {
  connectedReader: null,
  sdkInitialized: false,
  lastConnectionError: null,
  paymentIntentReady: false,
  currentPaymentIntent: null,
  connectionStage: 'idle',
  lastKnownReaderSerial: null,
  preferredReaderId: null,
  connectionAttempts: 0,
  lastSuccessfulConnection: null,
  simulationMode: true, // Default to simulation for easy testing
};

export const usePaymentStore = create<PaymentState>()(
  devtools(
    (set, get) => ({
  ...initialState,
  isProcessing: false,
  lastTransactionId: null,

  // Reader management
  setConnectedReader: (reader) => {
    set({
      connectedReader: reader,
      lastConnectionError: null,
      connectionStage: 'connected',
      lastKnownReaderSerial: reader?.serialNumber || null,
      preferredReaderId: reader?.id || null,
      connectionAttempts: 0,
      lastSuccessfulConnection: Date.now(),
    });
  },

  clearConnectedReader: () => {
    set({
      connectedReader: null,
      connectionStage: 'idle',
    });
  },

  setSdkInitialized: (initialized) => {
    set({ sdkInitialized: initialized });
  },

  setConnectionError: (error) => {
    set((state) => ({
      lastConnectionError: error,
      connectionStage: 'error',
      connectionAttempts: state.connectionAttempts + 1,
    }));
  },

  setConnectionStage: (stage) => {
    set({ connectionStage: stage });
  },

  // Payment intent management
  setPaymentIntentReady: (ready) => {
    set({ paymentIntentReady: ready });
  },

  setCurrentPaymentIntent: (intent) => {
    set({ currentPaymentIntent: intent });
  },

  setPreferredReader: (serialNumber, id) => {
    set({
      lastKnownReaderSerial: serialNumber,
      preferredReaderId: id,
    });
  },

  incrementConnectionAttempts: () => {
    set((state) => ({
      connectionAttempts: state.connectionAttempts + 1,
    }));
  },

  resetConnectionAttempts: () => {
    set({ connectionAttempts: 0 });
  },

  setSimulationMode: (enabled) => {
    set({ simulationMode: enabled });
  },

  setIsProcessing: (processing) => {
    set({ isProcessing: processing });
  },

  clearPaymentState: () => {
    set({
      ...initialState,
      isProcessing: false,
      lastTransactionId: null,
    });
  },

  // Async actions
  createPaymentIntent: async (params: PaymentIntentParams) => {
    const { setPaymentIntentReady, setCurrentPaymentIntent, shouldUseSimulation } = get();
    
    try {
      // Validate params
      if (!params.cart?.items?.length) {
        throw new Error('Cart is empty');
      }
      if (!params.locationId) {
        throw new Error('Location ID is required');
      }
      if (!params.franchiseId) {
        throw new Error('Franchise ID is required');
      }

      console.log('[PAYMENT] Creating payment intent with params:', params);
      
      if (shouldUseSimulation()) {
        // Create mock payment intent for simulation
        const mockPaymentIntent = {
          id: `pi_mock_${Date.now()}`,
          amount: params.cart.items.reduce((total, item) => {
            return total + (item.base_price * item.quantity);
          }, 0),
          currency: 'usd',
          client_secret: `pi_mock_${Date.now()}_secret`,
          status: 'requires_payment_method',
        };

        setCurrentPaymentIntent(mockPaymentIntent);
        setPaymentIntentReady(true);
        return mockPaymentIntent;
      } else {
        // Real Stripe API call would go here
        throw new Error('Real Stripe integration not implemented yet');
      }
    } catch (error: any) {
      console.error('[PAYMENT] Payment intent creation error:', error);
      setPaymentIntentReady(false);
      setCurrentPaymentIntent(null);
      throw error;
    }
  },

  simulatePaymentSuccess: async (params: PaymentIntentParams) => {
    const { setPaymentIntentReady, setCurrentPaymentIntent, setIsProcessing } = get();
    
    try {
      setIsProcessing(true);
      
      // Validate params
      if (!params.cart?.items?.length) {
        throw new Error('Cart is empty');
      }

      console.log('[PAYMENT] Simulating payment success with params:', params);
      
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const mockResult = {
        success: true,
        orderId: `order_${Date.now()}`,
        totalAmount: params.cart.items.reduce((total, item) => {
          return total + (item.base_price * item.quantity);
        }, 0),
        message: 'Payment simulated successfully',
        webhookTriggered: true,
        orderStatus: 'completed',
      };

      // Reset payment state after successful simulation
      setPaymentIntentReady(false);
      setCurrentPaymentIntent(null);
      
      return mockResult;
    } catch (error: any) {
      console.error('[PAYMENT] Payment simulation error:', error);
      throw error;
    } finally {
      setIsProcessing(false);
    }
  },

  processPayment: async (amount: number) => {
    const { shouldUseSimulation, setIsProcessing } = get();
    
    try {
      setIsProcessing(true);
      
      if (shouldUseSimulation()) {
        // Simulate payment processing
        console.log('[PAYMENT] Simulating payment processing for amount:', amount);
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        const transactionId = `txn_sim_${Date.now()}`;
        set({ lastTransactionId: transactionId });
        
        return {
          success: true,
          transactionId,
        };
      } else {
        // Real payment processing would go here
        throw new Error('Real payment processing not implemented yet');
      }
    } catch (error: any) {
      console.error('[PAYMENT] Payment processing error:', error);
      return {
        success: false,
        error: error.message,
      };
    } finally {
      setIsProcessing(false);
    }
  },

  // Helper functions
  isReaderConnected: () => {
    const { connectedReader, connectionStage } = get();
    return !!connectedReader && connectionStage === 'connected';
  },

  shouldUseSimulation: () => {
    const { simulationMode, connectedReader } = get();
    return simulationMode || !connectedReader;
  },
}),
    {
      name: 'payment-store',
    }
  )
);