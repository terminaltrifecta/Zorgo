import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  PaymentStep,
  PaymentProgressState,
  PaymentProgressActions,
  StripeReaderError
} from '../types/kiosk';

// Combined interface for the store
interface PaymentProgressStore extends PaymentProgressState, PaymentProgressActions {}

// Initial state
const initialState: PaymentProgressState = {
  currentStep: 'reader-connecting',
  previousStep: null,
  paymentAttempts: 0,
  lastError: null,
  orderTotal: 0,
  paymentIntent: null,
  stripeReaderId: null,
  isReaderConnected: false,
  isReaderUpdating: false,
  canRetry: false,
  savedOrderState: null,
};

// Helper function to determine if a step allows retries
const getRetryCapability = (step: PaymentStep, error: StripeReaderError | null): boolean => {
  // Steps that generally allow retries
  const retryableSteps: PaymentStep[] = [
    'reader-connecting',
    'awaiting-payment',
    'payment-failed',
    'reader-error'
  ];

  if (!retryableSteps.includes(step)) return false;

  // Check error-specific retry capability
  if (error) {
    return error.canRetry;
  }

  // Default retry capability for retryable steps
  return true;
};

// Helper function to determine if we can proceed to next step
const canProceedToNextStep = (
  isReaderConnected: boolean,
  isReaderUpdating: boolean,
  lastError: StripeReaderError | null,
  currentStep: PaymentStep
): boolean => {
  // Can't proceed if reader is updating
  if (isReaderUpdating) return false;

  // Can't proceed if there's an unresolved error
  if (lastError && !lastError.canRetry) return false;

  // Step-specific conditions
  switch (currentStep) {
    case 'reader-connecting':
      return isReaderConnected;

    case 'reader-ready':
      return isReaderConnected;

    case 'awaiting-payment':
      return isReaderConnected;

    case 'card-detected':
      return isReaderConnected;

    case 'processing-payment':
      return false; // Never proceed automatically during processing

    case 'payment-success':
      return true; // Can always proceed from success

    case 'payment-failed':
      return isReaderConnected && (lastError?.canRetry || false);

    case 'payment-cancelled':
      return isReaderConnected;

    case 'reader-error':
      return isReaderConnected && !lastError?.requiresReaderReconnection;

    case 'reader-updating':
      return false; // Never proceed during updates

    default:
      return false;
  }
};

export const usePaymentProgressStore = create<PaymentProgressStore>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // Actions
        setCurrentStep: (step: PaymentStep) => {
          const state = get();
          const canRetry = getRetryCapability(step, state.lastError);

          console.log(`[PaymentProgressStore] Setting current step: ${state.currentStep} -> ${step}`);

          set({
            previousStep: state.currentStep,
            currentStep: step,
            canRetry,
          });
        },

        setPreviousStep: (step: PaymentStep | null) => {
          set({ previousStep: step });
        },

        setReaderConnected: (connected: boolean) => {
          const state = get();

          console.log(`[PaymentProgressStore] Reader connection status: ${connected}`);

          set({
            isReaderConnected: connected,
            canRetry: getRetryCapability(state.currentStep, state.lastError),
          });

          // If reader disconnected, set appropriate error
          if (!connected && state.isReaderConnected) {
            set({
              lastError: {
                type: 'reader_disconnected',
                message: 'Card reader disconnected',
                canRetry: true,
                requiresReaderReconnection: true,
              },
              currentStep: 'reader-error',
            });
          }

          // If reader connected and we're in error state, try to recover
          if (connected && state.currentStep === 'reader-error') {
            const error = state.lastError;
            if (error?.type === 'reader_disconnected') {
              set({
                lastError: null,
                currentStep: 'reader-ready',
              });
            }
          }
        },

        setReaderUpdating: (updating: boolean) => {
          const state = get();

          console.log(`[PaymentProgressStore] Reader updating status: ${updating}`);

          set({
            isReaderUpdating: updating,
            canRetry: updating ? false : getRetryCapability(state.currentStep, state.lastError),
          });

          // Update step based on updating status
          if (updating && state.currentStep !== 'reader-updating') {
            set({
              previousStep: state.currentStep,
              currentStep: 'reader-updating',
            });
          } else if (!updating && state.currentStep === 'reader-updating') {
            // Return to previous step or ready state
            const targetStep = state.isReaderConnected ? 'reader-ready' : 'reader-connecting';
            set({
              currentStep: targetStep,
            });
          }
        },

        saveOrderState: (orderState: any) => {
          console.log('[PaymentProgressStore] Saving order state for recovery');
          set({ savedOrderState: orderState });
        },

        incrementAttempts: () => {
          const state = get();
          const newAttempts = state.paymentAttempts + 1;

          console.log(`[PaymentProgressStore] Incrementing payment attempts: ${newAttempts}`);

          set({ paymentAttempts: newAttempts });

          // If too many attempts, disable retries
          if (newAttempts >= 3) {
            console.warn('[PaymentProgressStore] Maximum payment attempts reached');
            set({
              canRetry: false,
              lastError: {
                type: 'payment_declined',
                message: 'Maximum payment attempts exceeded',
                canRetry: false,
                requiresReaderReconnection: false,
              },
            });
          }
        },

        setStripeError: (error: StripeReaderError | null) => {
          const state = get();

          if (error) {
            console.error('[PaymentProgressStore] Setting Stripe error:', error);

            // Determine appropriate step based on error type
            let targetStep: PaymentStep = state.currentStep;
            switch (error.type) {
              case 'reader_disconnected':
                targetStep = 'reader-error';
                break;
              case 'reader_updating':
                targetStep = 'reader-updating';
                break;
              case 'payment_declined':
              case 'card_read_error':
                targetStep = 'payment-failed';
                break;
              case 'network_error':
                targetStep = 'reader-error';
                break;
            }

            set({
              lastError: error,
              currentStep: targetStep,
              canRetry: error.canRetry,
            });
          } else {
            console.log('[PaymentProgressStore] Clearing error');
            set({
              lastError: null,
              canRetry: getRetryCapability(state.currentStep, null),
            });
          }
        },

        clearError: () => {
          const state = get();
          console.log('[PaymentProgressStore] Clearing error');

          set({
            lastError: null,
            canRetry: getRetryCapability(state.currentStep, null),
          });
        },

        resetProgress: () => {
          console.log('[PaymentProgressStore] Resetting payment progress');
          set({
            ...initialState,
            savedOrderState: get().savedOrderState, // Preserve order state
          });
        },

        canProceedToNextStep: () => {
          const state = get();
          return canProceedToNextStep(
            state.isReaderConnected,
            state.isReaderUpdating,
            state.lastError,
            state.currentStep
          );
        },

        // Additional utility methods
        getStepDescription: (step?: PaymentStep): string => {
          const targetStep = step || get().currentStep;

          const descriptions: Record<PaymentStep, string> = {
            'reader-connecting': 'Connecting to card reader...',
            'reader-ready': 'Card reader ready for payment',
            'awaiting-payment': 'Please tap, insert, or swipe your card',
            'card-detected': 'Card detected, processing...',
            'processing-payment': 'Processing your payment...',
            'payment-success': 'Payment successful!',
            'payment-failed': 'Payment failed, please try again',
            'payment-cancelled': 'Payment cancelled',
            'reader-error': 'Card reader error',
            'reader-updating': 'Card reader updating...',
          };

          return descriptions[targetStep] || 'Unknown payment step';
        },

        // Navigation helpers
        canGoBack: (): boolean => {
          const state = get();
          const nonBackableSteps: PaymentStep[] = [
            'processing-payment',
            'payment-success',
            'reader-updating'
          ];

          return !nonBackableSteps.includes(state.currentStep) && state.previousStep !== null;
        },

        goBackToPreviousStep: () => {
          const state = get();
          if (state.previousStep && get().canGoBack()) {
            console.log(`[PaymentProgressStore] Going back to previous step: ${state.previousStep}`);
            set({
              currentStep: state.previousStep,
              previousStep: null,
              lastError: null,
            });
          }
        },

        // Recovery methods
        recoverFromError: () => {
          const state = get();

          if (!state.lastError) return false;

          console.log('[PaymentProgressStore] Attempting error recovery');

          if (state.lastError.requiresReaderReconnection) {
            set({
              currentStep: 'reader-connecting',
              lastError: null,
            });
          } else if (state.lastError.canRetry) {
            // Return to appropriate retry step
            const retryStep = state.lastError.type === 'payment_declined'
              ? 'awaiting-payment'
              : 'reader-ready';

            set({
              currentStep: retryStep,
              lastError: null,
            });
          }

          return true;
        },

        // Debug methods
        getDebugInfo: () => {
          const state = get();
          return {
            currentStep: state.currentStep,
            previousStep: state.previousStep,
            isReaderConnected: state.isReaderConnected,
            isReaderUpdating: state.isReaderUpdating,
            paymentAttempts: state.paymentAttempts,
            canRetry: state.canRetry,
            canProceedToNextStep: state.canProceedToNextStep(),
            lastError: state.lastError,
            hasOrderState: !!state.savedOrderState,
          };
        },
      }),
      {
        name: 'payment-progress-store',
        storage: {
          getItem: async (name: string) => {
            try {
              const value = await AsyncStorage.getItem(name);
              return value ? JSON.parse(value) : null;
            } catch (error) {
              console.error(`[PaymentProgressStore] Failed to load persisted state:`, error);
              return null;
            }
          },
          setItem: async (name: string, value: any) => {
            try {
              await AsyncStorage.setItem(name, JSON.stringify(value));
            } catch (error) {
              console.error(`[PaymentProgressStore] Failed to persist state:`, error);
            }
          },
          removeItem: async (name: string) => {
            try {
              await AsyncStorage.removeItem(name);
            } catch (error) {
              console.error(`[PaymentProgressStore] Failed to remove persisted state:`, error);
            }
          },
        },
        // Only persist essential state, not transient data
        partialize: (state) => ({
          paymentAttempts: state.paymentAttempts,
          orderTotal: state.orderTotal,
          savedOrderState: state.savedOrderState,
          stripeReaderId: state.stripeReaderId,
        }),
      }
    ),
    { name: 'payment-progress-store' }
  )
);