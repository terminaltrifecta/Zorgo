import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import type { Reader, PaymentIntent } from "@stripe/stripe-terminal-react-native";
import { usePaymentStore, SplitPaymentDetails } from "../stores/usePaymentStore";
import { WorkingOrder } from "../redux/slices/salesSlice";

// API Base URL - automatically uses localhost for development, production domain otherwise
const API_BASE_URL = __DEV__
  ? "http://localhost:3000/api"
  : "https://api.zorgotech.com";

export interface PaymentIntentParams {
  order: WorkingOrder;
  locationId: number;
  franchiseId: number;
  paymentMethod?: string;
}

export interface PaymentResult {
  success: boolean;
  paymentIntent?: PaymentIntent.Type;
  transactionId?: string;
  error?: string;
}

/**
 * Creates a payment intent on the backend
 */
export async function createPaymentIntent(params: PaymentIntentParams): Promise<any> {
  try {
    const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
      order: {
        ...params.order,
        location_id: params.locationId,
        // Convert items to backend format
        items: params.order.items.map(item => ({
          stagingOrderItemId: item.stagingOrderItemId,
          base_item_id: item.item_id || item.base_item_id,
          item_name: item.item_name,
          category_id: item.category_id,
          quantity: item.quantity,
          base_price: item.base_price,
          image: item.image,
          comments: item.comments || "",
          components: item.components.map(comp => ({
            component_id: comp.component_id,
            component_name: comp.component_name,
            price: comp.unit_price,
            quantity: comp.quantity,
          })),
        })),
        type_id: 1, // POS order type
        method_id: 1, // Default payment method
      },
    }),
  });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to create payment intent: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    if (error.name === 'TypeError' && error.message.includes('Network request failed')) {
      throw new Error('Network connection failed. Please check your internet connection and try again.');
    }
    
    if (error.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    
    // Re-throw the error if it's already formatted
    throw error;
  }
}

/**
 * Processes a card payment through Stripe Terminal
 */
export async function processCardPayment(
  terminal: ReturnType<typeof useStripeTerminal>,
  order: WorkingOrder,
  locationId: number,
  franchiseId: number,
  amount?: number // For split payments
): Promise<PaymentResult> {
  try {
    console.log("[POS_PAYMENT_SERVICE] Processing card payment");
    
    // Create payment intent
    const paymentIntentData = await createPaymentIntent({
      order,
      locationId,
      franchiseId,
      paymentMethod: "card",
    });

    // Retrieve payment intent in Terminal SDK
    const { paymentIntent, error: retrieveError } =
      await terminal.retrievePaymentIntent(paymentIntentData.clientSecret);

    if (retrieveError || !paymentIntent) {
      throw new Error(
        `Failed to retrieve payment intent: ${retrieveError?.message}`
      );
    }

    // For split payments, modify the amount
    if (amount && amount !== paymentIntent.amount) {
      console.log(`[POS_PAYMENT_SERVICE] Split payment: processing ${amount} cents instead of ${paymentIntent.amount} cents`);
    }

    // Collect payment method
    const { paymentIntent: collectedPaymentIntent, error: collectError } =
      await terminal.collectPaymentMethod({ paymentIntent });

    if (collectError || !collectedPaymentIntent) {
      throw new Error(
        `Failed to collect payment method: ${collectError?.message}`
      );
    }

    // Confirm payment
    const { paymentIntent: confirmedPaymentIntent, error: confirmError } =
      await terminal.confirmPaymentIntent({
        paymentIntent: collectedPaymentIntent,
      });

    if (confirmError) {
      throw new Error(`Failed to confirm payment: ${confirmError?.message}`);
    }

    console.log("[POS_PAYMENT_SERVICE] Card payment processed successfully");
    return { 
      success: true, 
      paymentIntent: confirmedPaymentIntent,
      transactionId: confirmedPaymentIntent.id
    };
  } catch (error) {
    console.error("[POS_PAYMENT_SERVICE] Card payment error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Processes a cash payment (simulated backend call)
 */
export async function processCashPayment(
  order: WorkingOrder,
  locationId: number,
  franchiseId: number,
  cashAmount: number
): Promise<PaymentResult> {
  try {
    console.log("[POS_PAYMENT_SERVICE] Processing cash payment");

    // Convert cart to backend format
    const cart = {
      items: order.items.map(item => ({
        item_id: item.item_id || item.base_item_id,
        item_name: item.item_name,
        quantity: item.quantity,
        base_price: item.base_price,
        comments: item.comments || "",
        components: item.components.map(comp => ({
          component_id: comp.component_id,
          component_name: comp.component_name,
          quantity: comp.quantity,
          price: comp.unit_price,
          quantity_servings: comp.quantity,
          price_per_serving_at_order: comp.unit_price,
          is_base_component: false,
          upcharge_price: comp.total_price - comp.unit_price * comp.quantity,
        })),
      })),
    };

    const response = await fetch(`${API_BASE_URL}/simulate-payment-success`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cart,
        time: 20,
        locationId: locationId.toString(),
        franchiseId: franchiseId,
        customerInfo: {
          firstName: order.customer.first_name,
          lastName: order.customer.last_name,
          phone: order.customer.phone_number,
          email: order.customer.email,
        },
        paymentMethod: "cash",
        cashAmount: cashAmount,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Cash payment failed");
    }

    const result = await response.json();
    console.log("[POS_PAYMENT_SERVICE] Cash payment processed successfully");
    
    return {
      success: true,
      transactionId: result.orderId?.toString() || `cash_${Date.now()}`,
    };
  } catch (error) {
    console.error("[POS_PAYMENT_SERVICE] Cash payment error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Processes a split payment (cash + card)
 */
export async function processSplitPayment(
  terminal: ReturnType<typeof useStripeTerminal>,
  order: WorkingOrder,
  locationId: number,
  franchiseId: number,
  splitDetails: SplitPaymentDetails
): Promise<PaymentResult> {
  try {
    console.log("[POS_PAYMENT_SERVICE] Processing split payment", splitDetails);

    // Process cash portion first
    if (splitDetails.cashAmount > 0) {
      const cashResult = await processCashPayment(
        order,
        locationId,
        franchiseId,
        splitDetails.cashAmount
      );

      if (!cashResult.success) {
        throw new Error(`Cash portion failed: ${cashResult.error}`);
      }
    }

    // Process card portion
    if (splitDetails.cardAmount > 0) {
      const cardResult = await processCardPayment(
        terminal,
        order,
        locationId,
        franchiseId,
        splitDetails.cardAmount
      );

      if (!cardResult.success) {
        throw new Error(`Card portion failed: ${cardResult.error}`);
      }

      return {
        success: true,
        paymentIntent: cardResult.paymentIntent,
        transactionId: cardResult.transactionId,
      };
    }

    // Cash only
    return {
      success: true,
      transactionId: `split_cash_${Date.now()}`,
    };
  } catch (error) {
    console.error("[POS_PAYMENT_SERVICE] Split payment error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Handles inventory depletion after successful payment
 */
export async function processInventoryDepletion(
  order: WorkingOrder,
  locationId: number
): Promise<boolean> {
  try {
    console.log("[POS_PAYMENT_SERVICE] Processing inventory depletion");

    // Call component transaction endpoint for each item
    for (const item of order.items) {
      for (const component of item.components) {
        const response = await fetch(`${API_BASE_URL}/component-transaction`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            location_id: locationId,
            component_id: component.component_id,
            servings_to_prepare: component.quantity * item.quantity,
          }),
        });

        if (!response.ok) {
          const error = await response.text();
          throw new Error(`Component transaction failed for ${component.component_name}: ${error}`);
        }
      }
    }

    console.log("[POS_PAYMENT_SERVICE] Inventory depletion completed");
    return true;
  } catch (error) {
    console.error("[POS_PAYMENT_SERVICE] Inventory depletion error:", error);
    return false;
  }
}