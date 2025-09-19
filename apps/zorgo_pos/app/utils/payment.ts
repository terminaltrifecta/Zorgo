import { cashRegister } from "@/app/lib/cash_register";
import { processTerminalPayment, processSimulatedPayment } from "@/app/lib/terminalService";

const API_BASE_URL = __DEV__
  ? "http://localhost:3000/api"
  : "https://api.zorgotech.com";

// ========== INTERFACES ==========

export interface PaymentResult {
  success: boolean;
  transactionId?: string;
  error?: string;
}

export interface CardPaymentOptions {
  order: any; // Complete order object to be stored in Redis
  terminal?: any; // Stripe Terminal instance
  useSimulation?: boolean; // Whether to use simulated payment
  description?: string;
}

export interface SplitPaymentDetails {
  cashAmount: number; // in cents
  cardAmount: number; // in cents
  totalAmount: number; // in cents
}

export interface SplitPaymentResult {
  success: boolean;
  cashTransactionId?: string;
  cardTransactionId?: string;
  error?: string;
}

export interface RefundOptions {
  transactionId: string;
  amount?: number; // If not provided, full refund
  reason?: string;
}

export interface RefundResult {
  success: boolean;
  refundId?: string;
  error?: string;
}

// ========== STRIPE PAYMENT PROCESSING ==========

export async function processCardPayment(options: CardPaymentOptions): Promise<PaymentResult> {
  try {
    console.log("[STRIPE_PAYMENT] Processing card payment for order");

    // Check if we have a terminal instance for real payment processing
    if (options.terminal && !options.useSimulation) {
      console.log("[STRIPE_PAYMENT] Processing real terminal payment");
      const result = await processTerminalPayment(options.terminal, options.order);

      if (result.success && result.paymentIntent) {
        return {
          success: true,
          transactionId: result.paymentIntent.id,
        };
      } else {
        return {
          success: false,
          error: result.error || "Terminal payment failed",
        };
      }
    }

    // Fall back to simulated payment if no terminal or simulation requested
    if (options.terminal && options.useSimulation) {
      console.log("[STRIPE_PAYMENT] Processing simulated terminal payment");
      const result = await processSimulatedPayment(options.terminal, options.order);

      if (result.success && result.paymentIntent) {
        return {
          success: true,
          transactionId: result.paymentIntent.id,
        };
      } else {
        return {
          success: false,
          error: result.error || "Simulated payment failed",
        };
      }
    }

    // Legacy fallback: just create payment intent (no actual processing)
    console.log("[STRIPE_PAYMENT] No terminal available, creating payment intent only");
    const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order: options.order
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Payment intent creation failed: ${response.status} - ${error}`);
    }

    const { clientSecret } = await response.json();
    console.log("[STRIPE_PAYMENT] Payment intent created (no processing)");

    return {
      success: true,
      transactionId: clientSecret.split('_secret_')[0], // Extract payment intent ID
    };
  } catch (error) {
    console.error("[STRIPE_PAYMENT] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Payment failed",
    };
  }
}

export async function getStripeTerminalStatus(terminal?: any, connectedReader?: any): Promise<boolean> {
  // Check if terminal is ready for payments
  if (!terminal || !terminal.isInitialized) {
    return false;
  }

  if (!connectedReader) {
    return false;
  }

  return true;
}

// Note: Split payment processing has been moved to the payment store
// to avoid creating fake orders. See payment store processSplitPayment method.

export function validateSplitPayment(
  splitDetails: SplitPaymentDetails
): { valid: boolean; error?: string } {
  if (splitDetails.cashAmount < 0 || splitDetails.cardAmount < 0) {
    return { valid: false, error: "Payment amounts cannot be negative" };
  }

  if (splitDetails.cashAmount + splitDetails.cardAmount !== splitDetails.totalAmount) {
    return { valid: false, error: "Split amounts do not equal total" };
  }

  if (splitDetails.totalAmount <= 0) {
    return { valid: false, error: "Total amount must be greater than zero" };
  }

  return { valid: true };
}

// ========== REFUND PROCESSING ==========

export async function processRefund(options: RefundOptions): Promise<RefundResult> {
  try {
    console.log("[REFUND] Processing refund:", options);

    const response = await fetch(`${API_BASE_URL}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentIntentId: options.transactionId,
        amount: options.amount,
        reason: options.reason || "requested_by_customer",
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Refund failed: ${response.status} - ${error}`);
    }

    const result = await response.json();

    if (result.success) {
      return {
        success: true,
        refundId: result.refund.id,
      };
    } else {
      return {
        success: false,
        error: result.error || "Refund failed",
      };
    }
  } catch (error) {
    console.error("[REFUND] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Refund failed",
    };
  }
}

// ========== PAYMENT UTILITIES ==========

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount / 100);
}

export function calculateChange(amountPaid: number, total: number): number {
  return Math.max(0, amountPaid - total);
}

export function validatePaymentAmount(amount: number, total: number): { valid: boolean; error?: string } {
  if (amount < 0) {
    return { valid: false, error: "Payment amount cannot be negative" };
  }

  if (amount < total) {
    return { valid: false, error: "Payment amount is less than total" };
  }

  return { valid: true };
}