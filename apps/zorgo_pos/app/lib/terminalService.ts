import type { PaymentIntent } from "@stripe/stripe-terminal-react-native";

const API_BASE_URL = __DEV__
  ? "http://localhost:3000/api"
  : "https://api.zorgotech.com";

/**
 * Get connection token for Stripe Terminal SDK
 */
export async function getConnectionToken(): Promise<string> {
  try {
    const response = await fetch(`${API_BASE_URL}/connection-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locationId: "1" // This should be configurable based on the POS location
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get connection token: ${response.status} - ${error}`);
    }

    const { secret } = await response.json();
    return secret;
  } catch (error) {
    console.error("[TERMINAL_SERVICE] Failed to get connection token:", error);
    throw error;
  }
}

/**
 * Terminal payment result interface
 */
export interface TerminalPaymentResult {
  success: boolean;
  paymentIntent?: PaymentIntent.Type;
  error?: string;
}

/**
 * Process a payment using the Stripe Terminal
 */
export async function processTerminalPayment(
  terminal: any,
  order: any
): Promise<TerminalPaymentResult> {
  try {
    console.log("[TERMINAL_SERVICE] Starting terminal payment process");

    // 1. Create payment intent on backend
    const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Payment intent creation failed: ${response.status} - ${error}`);
    }

    const { clientSecret } = await response.json();
    console.log("[TERMINAL_SERVICE] Payment intent created");

    // 2. Retrieve payment intent from Stripe
    const retrieveResult = await terminal.retrievePaymentIntent(clientSecret);
    if (retrieveResult.error) {
      throw new Error(`Failed to retrieve payment intent: ${retrieveResult.error.message}`);
    }

    console.log("[TERMINAL_SERVICE] Payment intent retrieved");

    // 3. Collect payment method from reader
    const collectResult = await terminal.collectPaymentMethod({
      paymentIntent: retrieveResult.paymentIntent,
    });

    if (collectResult.error) {
      throw new Error(`Payment collection failed: ${collectResult.error.message}`);
    }

    console.log("[TERMINAL_SERVICE] Payment method collected");

    // 4. Confirm payment intent
    const confirmResult = await terminal.confirmPaymentIntent({
      paymentIntent: collectResult.paymentIntent,
    });

    if (confirmResult.error) {
      throw new Error(`Payment confirmation failed: ${confirmResult.error.message}`);
    }

    console.log("[TERMINAL_SERVICE] Payment confirmed successfully");

    return {
      success: true,
      paymentIntent: confirmResult.paymentIntent,
    };

  } catch (error: any) {
    console.error("[TERMINAL_SERVICE] Payment failed:", error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Process a simulated payment (for development)
 */
export async function processSimulatedPayment(
  terminal: any,
  order: any
): Promise<TerminalPaymentResult> {
  try {
    console.log("[TERMINAL_SERVICE] Starting simulated payment process");

    // 1. Create payment intent on backend
    const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Payment intent creation failed: ${response.status} - ${error}`);
    }

    const { clientSecret } = await response.json();
    console.log("[TERMINAL_SERVICE] Payment intent created for simulation");

    // 2. Retrieve payment intent from Stripe
    const retrieveResult = await terminal.retrievePaymentIntent(clientSecret);
    if (retrieveResult.error) {
      throw new Error(`Failed to retrieve payment intent: ${retrieveResult.error.message}`);
    }

    // 3. Set simulated card for testing
    await terminal.setSimulatedCard("4242424242424242");

    // 4. Collect payment method (simulated)
    const collectResult = await terminal.collectPaymentMethod({
      paymentIntent: retrieveResult.paymentIntent,
    });

    if (collectResult.error) {
      throw new Error(`Simulated payment collection failed: ${collectResult.error.message}`);
    }

    console.log("[TERMINAL_SERVICE] Simulated payment method collected");

    // 5. Confirm payment intent
    const confirmResult = await terminal.confirmPaymentIntent({
      paymentIntent: collectResult.paymentIntent,
    });

    if (confirmResult.error) {
      throw new Error(`Simulated payment confirmation failed: ${confirmResult.error.message}`);
    }

    console.log("[TERMINAL_SERVICE] Simulated payment confirmed successfully");

    return {
      success: true,
      paymentIntent: confirmResult.paymentIntent,
    };

  } catch (error: any) {
    console.error("[TERMINAL_SERVICE] Simulated payment failed:", error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Cancel the current payment in progress
 */
export async function cancelPayment(terminal: any): Promise<boolean> {
  try {
    console.log("[TERMINAL_SERVICE] Cancelling payment");
    const result = await terminal.cancelCollectPaymentMethod();

    if (result.error) {
      console.error("[TERMINAL_SERVICE] Payment cancellation failed:", result.error.message);
      return false;
    }

    console.log("[TERMINAL_SERVICE] Payment cancelled successfully");
    return true;
  } catch (error: any) {
    console.error("[TERMINAL_SERVICE] Payment cancellation error:", error);
    return false;
  }
}

/**
 * Check if terminal is ready for payments
 */
export function isTerminalReady(terminal: any, connectedReader: any): boolean {
  return !!(terminal && terminal.isInitialized && connectedReader);
}

/**
 * Get user-friendly error message for terminal errors
 */
export function getTerminalErrorMessage(error: string): string {
  const errorMap: Record<string, string> = {
    'canceled': 'Payment was cancelled',
    'cancelled': 'Payment was cancelled',
    'declined': 'Card was declined',
    'expired': 'Payment timed out',
    'timeout': 'Payment timed out',
    'network_error': 'Network connection failed',
    'not_connected': 'Card reader not connected',
    'busy': 'Card reader is busy',
    'offline': 'Card reader is offline',
    'invalid_request': 'Invalid payment request',
    'card_declined': 'Card was declined',
    'insufficient_funds': 'Insufficient funds',
    'lost_connection': 'Lost connection to card reader',
    'payment_failed': 'Payment processing failed',
  };

  const normalizedError = error.toLowerCase();

  // Check for exact matches first
  if (errorMap[normalizedError]) {
    return errorMap[normalizedError];
  }

  // Check for partial matches
  for (const [key, message] of Object.entries(errorMap)) {
    if (normalizedError.includes(key)) {
      return message;
    }
  }

  return error; // Return original error if no mapping found
}

/**
 * Validate payment amount before processing
 */
export function validatePaymentAmount(amount: number): { valid: boolean; error?: string } {
  if (amount <= 0) {
    return { valid: false, error: "Payment amount must be greater than zero" };
  }

  if (amount > 999999) { // $9,999.99 max
    return { valid: false, error: "Payment amount exceeds maximum limit" };
  }

  return { valid: true };
}

/**
 * Format amount for display in terminal operations
 */
export function formatAmountForTerminal(amount: number): number {
  // Stripe expects amounts in cents (smallest currency unit)
  return Math.round(amount * 100);
}