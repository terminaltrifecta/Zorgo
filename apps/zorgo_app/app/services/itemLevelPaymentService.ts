import { WorkingOrder } from "../redux/slices/salesSlice";
import { PaymentMethodType, SplitPaymentDetails } from "../stores/usePaymentStore";
import { 
  processCardPayment, 
  processCashPayment, 
  processSplitPayment,
  PaymentResult 
} from "./paymentService";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";

// Item-level payment details
export interface ItemPaymentDetails {
  itemIndex: number;
  itemName: string;
  totalAmount: number; // in cents
  paymentMethod: PaymentMethodType;
  splitDetails?: SplitPaymentDetails;
  isPaid: boolean;
  transactionId?: string;
}

// Group payment session for managing item-level payments
export interface GroupPaymentSession {
  sessionId: string;
  originalOrder: WorkingOrder;
  itemPayments: ItemPaymentDetails[];
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  isComplete: boolean;
  completedTransactions: string[];
}

class ItemLevelPaymentService {
  private activeSessions: Map<string, GroupPaymentSession> = new Map();

  /**
   * Create a new group payment session for item-level splitting
   */
  createGroupPaymentSession(order: WorkingOrder): GroupPaymentSession {
    const sessionId = `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Calculate individual item totals
    const itemPayments: ItemPaymentDetails[] = order.items.map((item, index) => {
      const itemTotal = (item.base_price + 
        item.components.reduce((sum, comp) => sum + comp.total_price, 0)
      ) * item.quantity;

      return {
        itemIndex: index,
        itemName: item.item_name,
        totalAmount: itemTotal,
        paymentMethod: "card", // default method
        isPaid: false,
      };
    });

    const totalAmount = itemPayments.reduce((sum, item) => sum + item.totalAmount, 0);

    const session: GroupPaymentSession = {
      sessionId,
      originalOrder: order,
      itemPayments,
      totalAmount,
      paidAmount: 0,
      remainingAmount: totalAmount,
      isComplete: false,
      completedTransactions: [],
    };

    this.activeSessions.set(sessionId, session);
    
    console.log(`[ITEM_PAYMENT_SERVICE] Created group payment session: ${sessionId}`);
    console.log(`[ITEM_PAYMENT_SERVICE] Total items: ${itemPayments.length}, Total amount: $${totalAmount / 100}`);
    
    return session;
  }

  /**
   * Get an active group payment session
   */
  getGroupPaymentSession(sessionId: string): GroupPaymentSession | null {
    return this.activeSessions.get(sessionId) || null;
  }

  /**
   * Update payment method for a specific item
   */
  updateItemPaymentMethod(
    sessionId: string, 
    itemIndex: number, 
    paymentMethod: PaymentMethodType,
    splitDetails?: SplitPaymentDetails
  ): boolean {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      console.error(`[ITEM_PAYMENT_SERVICE] Session not found: ${sessionId}`);
      return false;
    }

    const itemPayment = session.itemPayments[itemIndex];
    if (!itemPayment) {
      console.error(`[ITEM_PAYMENT_SERVICE] Item not found: ${itemIndex}`);
      return false;
    }

    if (itemPayment.isPaid) {
      console.error(`[ITEM_PAYMENT_SERVICE] Item already paid: ${itemIndex}`);
      return false;
    }

    itemPayment.paymentMethod = paymentMethod;
    itemPayment.splitDetails = splitDetails;

    console.log(`[ITEM_PAYMENT_SERVICE] Updated payment method for item ${itemIndex}: ${paymentMethod}`);
    return true;
  }

  /**
   * Process payment for a specific item
   */
  async processItemPayment(
    sessionId: string,
    itemIndex: number,
    terminal: ReturnType<typeof useStripeTerminal>,
    locationId: number,
    franchiseId: number
  ): Promise<PaymentResult> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return { success: false, error: "Payment session not found" };
    }

    const itemPayment = session.itemPayments[itemIndex];
    if (!itemPayment) {
      return { success: false, error: "Item not found" };
    }

    if (itemPayment.isPaid) {
      return { success: false, error: "Item already paid" };
    }

    try {
      console.log(`[ITEM_PAYMENT_SERVICE] Processing payment for item ${itemIndex}: ${itemPayment.itemName}`);

      // Create a temporary order with just this item
      const itemOrder: WorkingOrder = {
        ...session.originalOrder,
        items: [session.originalOrder.items[itemIndex]]
      };

      let paymentResult: PaymentResult;

      switch (itemPayment.paymentMethod) {
        case "card":
          paymentResult = await processCardPayment(
            terminal,
            itemOrder,
            locationId,
            franchiseId
          );
          break;

        case "cash":
          paymentResult = await processCashPayment(
            itemOrder,
            locationId,
            franchiseId,
            itemPayment.totalAmount
          );
          break;

        case "split":
          if (!itemPayment.splitDetails) {
            return { success: false, error: "Split payment details not configured" };
          }
          paymentResult = await processSplitPayment(
            terminal,
            itemOrder,
            locationId,
            franchiseId,
            itemPayment.splitDetails
          );
          break;

        default:
          return { success: false, error: "Invalid payment method" };
      }

      if (paymentResult.success) {
        // Mark item as paid
        itemPayment.isPaid = true;
        itemPayment.transactionId = paymentResult.transactionId;

        // Update session totals
        session.paidAmount += itemPayment.totalAmount;
        session.remainingAmount -= itemPayment.totalAmount;
        
        if (paymentResult.transactionId) {
          session.completedTransactions.push(paymentResult.transactionId);
        }

        // Check if all items are paid
        if (session.itemPayments.every(item => item.isPaid)) {
          session.isComplete = true;
          console.log(`[ITEM_PAYMENT_SERVICE] Group payment session completed: ${sessionId}`);
        }

        console.log(`[ITEM_PAYMENT_SERVICE] Item ${itemIndex} paid successfully. Remaining: $${session.remainingAmount / 100}`);
      }

      return paymentResult;
    } catch (error: any) {
      console.error(`[ITEM_PAYMENT_SERVICE] Error processing item payment:`, error);
      return { success: false, error: error.message || "Payment processing failed" };
    }
  }

  /**
   * Get payment summary for a group session
   */
  getPaymentSummary(sessionId: string): {
    totalItems: number;
    paidItems: number;
    remainingItems: number;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
    paymentBreakdown: { method: PaymentMethodType; amount: number; count: number }[];
  } | null {
    const session = this.activeSessions.get(sessionId);
    if (!session) return null;

    const paidItems = session.itemPayments.filter(item => item.isPaid);
    const remainingItems = session.itemPayments.filter(item => !item.isPaid);

    // Calculate payment method breakdown
    const breakdown = paidItems.reduce((acc, item) => {
      const existing = acc.find(b => b.method === item.paymentMethod);
      if (existing) {
        existing.amount += item.totalAmount;
        existing.count += 1;
      } else {
        acc.push({
          method: item.paymentMethod,
          amount: item.totalAmount,
          count: 1,
        });
      }
      return acc;
    }, [] as { method: PaymentMethodType; amount: number; count: number }[]);

    return {
      totalItems: session.itemPayments.length,
      paidItems: paidItems.length,
      remainingItems: remainingItems.length,
      totalAmount: session.totalAmount,
      paidAmount: session.paidAmount,
      remainingAmount: session.remainingAmount,
      paymentBreakdown: breakdown,
    };
  }

  /**
   * Complete a group payment session and clean up
   */
  completeGroupPaymentSession(sessionId: string): boolean {
    const session = this.activeSessions.get(sessionId);
    if (!session) return false;

    if (!session.isComplete) {
      console.error(`[ITEM_PAYMENT_SERVICE] Cannot complete session - not all items paid: ${sessionId}`);
      return false;
    }

    console.log(`[ITEM_PAYMENT_SERVICE] Completing group payment session: ${sessionId}`);
    console.log(`[ITEM_PAYMENT_SERVICE] Completed transactions:`, session.completedTransactions);

    // Clean up the session
    this.activeSessions.delete(sessionId);

    return true;
  }

  /**
   * Cancel a group payment session (with refund handling if needed)
   */
  cancelGroupPaymentSession(sessionId: string): boolean {
    const session = this.activeSessions.get(sessionId);
    if (!session) return false;

    console.log(`[ITEM_PAYMENT_SERVICE] Canceling group payment session: ${sessionId}`);

    if (session.completedTransactions.length > 0) {
      console.warn(`[ITEM_PAYMENT_SERVICE] Session has completed transactions that may need refunding:`, session.completedTransactions);
      // TODO: Implement refund logic for completed transactions
    }

    // Clean up the session
    this.activeSessions.delete(sessionId);

    return true;
  }

  /**
   * Get all active sessions (for debugging/admin purposes)
   */
  getActiveSessions(): GroupPaymentSession[] {
    return Array.from(this.activeSessions.values());
  }
}

// Export singleton instance
export const itemLevelPaymentService = new ItemLevelPaymentService();

export default itemLevelPaymentService;