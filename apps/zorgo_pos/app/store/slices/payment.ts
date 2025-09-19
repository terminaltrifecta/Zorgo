import { create } from "zustand";
import { processCardPayment, validateSplitPayment, SplitPaymentDetails } from "@/app/utils/payment";
import { drawerReportGenerator } from "@/app/utils/data_gen/drawer_report";
import { cashRegister } from "@/app/lib/cash_register";
import { useCashDrawerStore } from "./cashDrawer";

const API_BASE_URL = __DEV__
  ? "http://localhost:3000/api"
  : "https://api.zorgotech.com";

// Helper function to convert Payment to Order format for backend
function convertPaymentToOrder(payment: Payment): any {
    return {
        customer: {
            first_name: "POS",
            last_name: "Customer",
            phone: "000-000-0000",
            email: undefined // Customer info can be added to Payment interface later if needed
        },
        location_id: 1, // TODO: Make this configurable based on POS location
        method_id: 2, // POS payment method
        type_id: 1, // TODO: Make this configurable based on order type (dine-in, takeout, etc.)
        items: payment.items.map(item => {
            // Safely parse item ID
            const itemId = typeof item.id === 'string' ? parseInt(item.id, 10) : item.id;
            if (isNaN(itemId)) {
                console.warn(`[PAYMENT_STORE] Invalid item ID: ${item.id}, using fallback`);
            }

            return {
                item_id: isNaN(itemId) ? 1 : itemId, // Fallback to item ID 1 if parsing fails
                quantity: item.quantity || 1,
                price: item.price || 0,
                components: [], // TODO: Populate from menu data when menu integration is ready
                selections: [], // TODO: Populate rule-based selections when menu integration is ready
                attached_items: []
            };
        })
    };
}

export type PaymentMethod = 'cash' | 'card' | 'split';
export type PaymentStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';

export interface PaymentItem {
    id: string;
    name: string;
    price: number;
    quantity: number;
    total: number;
}

export interface Payment {
    id: string;
    method: PaymentMethod;
    amount: number;
    status: PaymentStatus;
    timestamp: Date;
    items: PaymentItem[];
    orderId?: string;
    transactionId?: string;
    receiptNumber?: string;
    customerId?: string;

    // Cash-specific fields
    cashReceived?: number;
    changeAmount?: number;

    // Card-specific fields
    cardType?: string;
    last4Digits?: string;
    authCode?: string;

    // Split payment fields
    cashAmount?: number;
    cardAmount?: number;
}

interface PaymentState {
    // Current transaction
    currentPayment: Payment | null;
    paymentItems: PaymentItem[];

    // Payment amounts
    subtotal: number;
    tax: number;
    total: number;
    amountPaid: number;
    changeAmount: number;

    // Payment processing
    isProcessing: boolean;
    paymentMethod: PaymentMethod;

    // Transaction history
    recentPayments: Payment[];

    // Error handling
    error: string | null;
    lastError: string | null;

    // Terminal integration
    terminal: any | null;
    useSimulation: boolean;

    // Actions
    startPayment: (items: PaymentItem[], method: PaymentMethod) => void;
    setPaymentMethod: (method: PaymentMethod) => void;
    addPaymentItem: (item: PaymentItem) => void;
    removePaymentItem: (itemId: string) => void;
    updatePaymentItem: (itemId: string, updates: Partial<PaymentItem>) => void;
    clearPaymentItems: () => void;

    // Payment processing
    processCashPayment: (cashReceived: number) => Promise<void>;
    processCardPayment: (cardInfo?: any) => Promise<void>;
    processSplitPayment: (cashAmount: number, cardAmount: number) => Promise<void>;
    completePayment: () => Promise<void>;
    cancelPayment: () => void;
    refundPayment: (paymentId: string) => Promise<void>;

    // Cash drawer integration
    openCashDrawer: () => Promise<void>;

    // Utility actions
    calculateTotals: () => void;
    clearError: () => void;
    resetPayment: () => void;
    setError: (error: string) => void;

    // Terminal actions
    setTerminal: (terminal: any) => void;
    setUseSimulation: (useSimulation: boolean) => void;
}

export const usePaymentStore = create<PaymentState>()(
    (set, get) => ({
        // Initial state
        currentPayment: null,
        paymentItems: [],
        subtotal: 0,
        tax: 0,
        total: 0,
        amountPaid: 0,
        changeAmount: 0,
        isProcessing: false,
        paymentMethod: 'cash',
        recentPayments: [],
        error: null,
        lastError: null,

        // Terminal state
        terminal: null,
        useSimulation: __DEV__, // Use simulation in development by default

        // Start a new payment transaction
        startPayment: (items: PaymentItem[], method: PaymentMethod) => {
            const paymentId = `payment-${Date.now()}`;
            const timestamp = new Date();

            const newPayment: Payment = {
                id: paymentId,
                method,
                amount: 0, // Will be calculated
                status: 'pending',
                timestamp,
                items,
            };

            set({
                currentPayment: newPayment,
                paymentItems: items,
                paymentMethod: method,
                error: null
            });

            get().calculateTotals();
            console.log(`[PAYMENT_STORE] Started ${method} payment:`, paymentId);
        },

        // Set payment method
        setPaymentMethod: (method: PaymentMethod) => {
            set({ paymentMethod: method });

            const { currentPayment } = get();
            if (currentPayment) {
                set({
                    currentPayment: {
                        ...currentPayment,
                        method
                    }
                });
            }
        },

        // Add item to payment
        addPaymentItem: (item: PaymentItem) => {
            const { paymentItems } = get();
            const existingItemIndex = paymentItems.findIndex(i => i.id === item.id);

            let updatedItems;
            if (existingItemIndex >= 0) {
                // Update existing item quantity
                updatedItems = paymentItems.map((i, index) =>
                    index === existingItemIndex
                        ? { ...i, quantity: i.quantity + item.quantity, total: (i.quantity + item.quantity) * i.price }
                        : i
                );
            } else {
                // Add new item
                updatedItems = [...paymentItems, { ...item, total: item.price * item.quantity }];
            }

            set({ paymentItems: updatedItems });
            get().calculateTotals();
        },

        // Remove item from payment
        removePaymentItem: (itemId: string) => {
            const { paymentItems } = get();
            const updatedItems = paymentItems.filter(item => item.id !== itemId);
            set({ paymentItems: updatedItems });
            get().calculateTotals();
        },

        // Update payment item
        updatePaymentItem: (itemId: string, updates: Partial<PaymentItem>) => {
            const { paymentItems } = get();
            const updatedItems = paymentItems.map(item =>
                item.id === itemId
                    ? { ...item, ...updates, total: (updates.price || item.price) * (updates.quantity || item.quantity) }
                    : item
            );
            set({ paymentItems: updatedItems });
            get().calculateTotals();
        },

        // Clear all payment items
        clearPaymentItems: () => {
            set({ paymentItems: [] });
            get().calculateTotals();
        },

        // Process cash payment
        processCashPayment: async (cashReceived: number) => {
            const { total, currentPayment } = get();

            if (!currentPayment) {
                set({ error: "No active payment to process" });
                return;
            }

            if (cashReceived < total) {
                set({ error: "Insufficient cash received" });
                return;
            }

            try {
                set({ isProcessing: true, error: null });

                const changeAmount = cashReceived - total;
                const totalCents = Math.round(total * 100);

                // Open cash drawer
                const drawerOpened = await cashRegister.openDrawer();
                if (!drawerOpened) {
                    console.warn("[PAYMENT_STORE] Cash drawer failed to open");
                }

                // Record cash transaction
                drawerReportGenerator.addTransaction({
                    transactionId: `cash_${Date.now()}`,
                    type: "cash",
                    amount: totalCents,
                    orderId: currentPayment.id,
                });

                const updatedPayment: Payment = {
                    ...currentPayment,
                    status: 'processing',
                    cashReceived,
                    changeAmount,
                    amount: total,
                    transactionId: `cash_${Date.now()}`,
                };

                set({
                    currentPayment: updatedPayment,
                    amountPaid: total,
                    changeAmount,
                });

                // Complete the payment
                await get().completePayment();

                console.log(`[PAYMENT_STORE] Cash payment processed: $${total}, Change: $${changeAmount}`);

            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to process cash payment";
                console.error("[PAYMENT_STORE] Cash payment failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage,
                    isProcessing: false
                });
            }
        },

        // Process card payment
        processCardPayment: async (cardInfo?: any) => {
            const { total, currentPayment } = get();

            if (!currentPayment) {
                set({ error: "No active payment to process" });
                return;
            }

            try {
                set({ isProcessing: true, error: null });

                const totalCents = Math.round(total * 100);

                // Convert payment to order format and process via Stripe
                const order = convertPaymentToOrder(currentPayment);
                const { terminal, useSimulation } = get();
                const cardResult = await processCardPayment({
                    order: order,
                    terminal: terminal,
                    useSimulation: useSimulation,
                    description: `Order ${currentPayment.id}`,
                });

                if (!cardResult.success) {
                    throw new Error(cardResult.error || "Card payment failed");
                }

                const updatedPayment: Payment = {
                    ...currentPayment,
                    status: 'processing',
                    amount: total,
                    cardType: cardInfo?.cardType || 'Unknown',
                    last4Digits: cardInfo?.last4Digits || '****',
                    authCode: `AUTH${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
                    transactionId: cardResult.transactionId,
                };

                set({
                    currentPayment: updatedPayment,
                    amountPaid: total,
                    changeAmount: 0,
                });

                await get().completePayment();

                console.log(`[PAYMENT_STORE] Card payment processed: $${total}`);

            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to process card payment";
                console.error("[PAYMENT_STORE] Card payment failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage,
                    isProcessing: false
                });
            }
        },

        // Process split payment
        processSplitPayment: async (cashAmount: number, cardAmount: number) => {
            const { total, currentPayment } = get();

            if (!currentPayment) {
                set({ error: "No active payment to process" });
                return;
            }

            const totalCents = Math.round(total * 100);
            const cashCents = Math.round(cashAmount * 100);
            const cardCents = Math.round(cardAmount * 100);

            const splitDetails: SplitPaymentDetails = {
                cashAmount: cashCents,
                cardAmount: cardCents,
                totalAmount: totalCents,
            };

            const validation = validateSplitPayment(splitDetails);
            if (!validation.valid) {
                set({ error: validation.error });
                return;
            }

            try {
                set({ isProcessing: true, error: null });

                let cashTransactionId: string | undefined;
                let cardTransactionId: string | undefined;

                // Process cash portion
                if (cashCents > 0) {
                    const drawerOpened = await cashRegister.openDrawer();
                    if (!drawerOpened) {
                        console.warn("[PAYMENT_STORE] Cash drawer failed to open, continuing...");
                    }
                    cashTransactionId = `cash_${Date.now()}`;
                    console.log("[PAYMENT_STORE] Split cash portion processed:", cashTransactionId);
                }

                // Process card portion using the actual order (not a fake one)
                if (cardCents > 0) {
                    const order = convertPaymentToOrder(currentPayment);
                    const { terminal, useSimulation } = get();

                    const cardResult = await processCardPayment({
                        order: order,
                        terminal: terminal,
                        useSimulation: useSimulation,
                        description: `Split Payment - Card Portion: $${cardAmount}`,
                    });

                    if (!cardResult.success) {
                        throw new Error(cardResult.error || "Split card payment failed");
                    }

                    cardTransactionId = cardResult.transactionId;
                    console.log("[PAYMENT_STORE] Split card portion processed:", cardTransactionId);
                }

                // Record cash portion in drawer report
                if (cashCents > 0 && cashTransactionId) {
                    drawerReportGenerator.addTransaction({
                        transactionId: cashTransactionId,
                        type: "split_cash",
                        amount: cashCents,
                        orderId: currentPayment.id,
                    });
                }

                const updatedPayment: Payment = {
                    ...currentPayment,
                    status: 'processing',
                    amount: total,
                    cashAmount,
                    cardAmount,
                    transactionId: cardTransactionId || cashTransactionId || `split_${Date.now()}`,
                };

                set({
                    currentPayment: updatedPayment,
                    amountPaid: total,
                    changeAmount: 0,
                });

                await get().completePayment();

                console.log(`[PAYMENT_STORE] Split payment processed: Cash $${cashAmount}, Card $${cardAmount}`);

            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to process split payment";
                console.error("[PAYMENT_STORE] Split payment failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage,
                    isProcessing: false
                });
            }
        },

        // Complete payment
        completePayment: async () => {
            const { currentPayment, recentPayments, paymentMethod } = get();

            if (!currentPayment) {
                set({ error: "No payment to complete" });
                return;
            }

            try {
                // For card payments, the order is already processed by the Stripe webhook
                // when the terminal payment was confirmed. We just need to mark as completed.

                // For cash/split payments, we need to manually process the order
                if (paymentMethod === 'cash' || (paymentMethod === 'split' && currentPayment.cashAmount && currentPayment.cashAmount > 0)) {
                    console.log("[PAYMENT_STORE] Processing order for cash/split payment");

                    const order = convertPaymentToOrder(currentPayment);

                    // Use the process-cash-payment endpoint that calls processOrderToDatabase directly
                    const orderResponse = await fetch(`${API_BASE_URL}/process-cash-payment`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ order })
                    });

                    if (orderResponse.ok) {
                        const result = await orderResponse.json();
                        console.log("[PAYMENT_STORE] Cash order processed successfully:", result.orderId);
                    } else {
                        console.warn("[PAYMENT_STORE] Cash order processing failed, but payment completed");
                    }
                } else {
                    // Card payments: order was already processed by Stripe webhook
                    console.log("[PAYMENT_STORE] Card payment - order already processed by webhook");
                }

                const completedPayment: Payment = {
                    ...currentPayment,
                    status: 'completed',
                    receiptNumber: `RCP${Date.now()}`,
                };

                set({
                    currentPayment: completedPayment,
                    recentPayments: [completedPayment, ...recentPayments.slice(0, 9)], // Keep last 10
                    isProcessing: false,
                });

                console.log(`[PAYMENT_STORE] Payment completed:`, completedPayment.id);

            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to complete payment";
                console.error("[PAYMENT_STORE] Payment completion failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage,
                    isProcessing: false
                });
            }
        },

        // Cancel payment
        cancelPayment: () => {
            set({
                currentPayment: null,
                paymentItems: [],
                subtotal: 0,
                tax: 0,
                total: 0,
                amountPaid: 0,
                changeAmount: 0,
                isProcessing: false,
                error: null,
            });
            console.log("[PAYMENT_STORE] Payment cancelled");
        },

        // Refund payment
        refundPayment: async (paymentId: string) => {
            const { recentPayments } = get();

            try {
                set({ isProcessing: true, error: null });

                const paymentIndex = recentPayments.findIndex(p => p.id === paymentId);
                if (paymentIndex === -1) {
                    throw new Error("Payment not found");
                }

                const payment = recentPayments[paymentIndex];
                if (!payment.transactionId) {
                    throw new Error("No transaction ID found for refund");
                }

                // Process refund via backend API
                const response = await fetch(`${API_BASE_URL}/refund`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        paymentIntentId: payment.transactionId,
                        reason: "requested_by_customer",
                    }),
                });

                if (!response.ok) {
                    const error = await response.text();
                    throw new Error(`Refund failed: ${response.status} - ${error}`);
                }

                const result = await response.json();
                if (!result.success) {
                    throw new Error(result.error || "Refund failed");
                }

                const updatedPayments = recentPayments.map(p =>
                    p.id === paymentId
                        ? { ...p, status: 'refunded' as PaymentStatus }
                        : p
                );

                set({
                    recentPayments: updatedPayments,
                    isProcessing: false,
                });

                console.log(`[PAYMENT_STORE] Payment refunded: ${paymentId}, Refund ID: ${result.refund.id}`);

            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to refund payment";
                console.error("[PAYMENT_STORE] Refund failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage,
                    isProcessing: false
                });
            }
        },

        // Open cash drawer
        openCashDrawer: async () => {
            try {
                const cashDrawerStore = useCashDrawerStore.getState();
                await cashDrawerStore.openDrawer();
                console.log("[PAYMENT_STORE] Cash drawer opened");
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to open cash drawer";
                console.error("[PAYMENT_STORE] Failed to open cash drawer:", errorMessage);
                // Don't fail the payment if cash drawer fails
                set({ lastError: errorMessage });
            }
        },

        // Calculate payment totals
        calculateTotals: () => {
            const { paymentItems } = get();

            const subtotal = paymentItems.reduce((sum, item) => sum + item.total, 0);
            const tax = subtotal * 0.08; // 8% tax rate
            const total = subtotal + tax;

            set({
                subtotal: Math.round(subtotal * 100) / 100,
                tax: Math.round(tax * 100) / 100,
                total: Math.round(total * 100) / 100,
            });

            // Update current payment if exists
            const { currentPayment } = get();
            if (currentPayment) {
                set({
                    currentPayment: {
                        ...currentPayment,
                        amount: total,
                        items: paymentItems,
                    }
                });
            }
        },

        // Clear error
        clearError: () => {
            set({ error: null });
        },

        // Reset payment state
        resetPayment: () => {
            set({
                currentPayment: null,
                paymentItems: [],
                subtotal: 0,
                tax: 0,
                total: 0,
                amountPaid: 0,
                changeAmount: 0,
                isProcessing: false,
                paymentMethod: 'cash',
                error: null,
            });
        },

        // Set error manually
        setError: (error: string) => {
            set({ error, lastError: error });
        },

        // Terminal actions
        setTerminal: (terminal: any) => {
            set({ terminal });
        },

        setUseSimulation: (useSimulation: boolean) => {
            set({ useSimulation });
        },
    })
);

// Selector hooks for easy access
export const useCurrentPayment = () => usePaymentStore((state) => state.currentPayment);
export const usePaymentItems = () => usePaymentStore((state) => state.paymentItems);
export const usePaymentTotals = () => usePaymentStore((state) => ({
    subtotal: state.subtotal,
    tax: state.tax,
    total: state.total,
    amountPaid: state.amountPaid,
    changeAmount: state.changeAmount,
}));
export const usePaymentStatus = () => usePaymentStore((state) => ({
    isProcessing: state.isProcessing,
    paymentMethod: state.paymentMethod,
    error: state.error,
}));
export const useRecentPayments = () => usePaymentStore((state) => state.recentPayments);
export const usePaymentActions = () => usePaymentStore((state) => ({
    startPayment: state.startPayment,
    setPaymentMethod: state.setPaymentMethod,
    addPaymentItem: state.addPaymentItem,
    removePaymentItem: state.removePaymentItem,
    updatePaymentItem: state.updatePaymentItem,
    clearPaymentItems: state.clearPaymentItems,
    processCashPayment: state.processCashPayment,
    processCardPayment: state.processCardPayment,
    processSplitPayment: state.processSplitPayment,
    completePayment: state.completePayment,
    cancelPayment: state.cancelPayment,
    refundPayment: state.refundPayment,
    openCashDrawer: state.openCashDrawer,
    calculateTotals: state.calculateTotals,
    clearError: state.clearError,
    resetPayment: state.resetPayment,
}));

export default usePaymentStore;