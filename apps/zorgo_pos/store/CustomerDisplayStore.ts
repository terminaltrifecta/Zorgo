import { create } from "zustand";

export type DisplayMode =
	| "idle"
	| "payment_summary"
	| "cash_due"
	| "cash_change"
	| "partial_paid";

interface PaymentSummaryPayload {
	subtotal: number;
	tax: number;
	serviceFee: number;
	discount: number;
	tip: number;
	total: number;
}

interface CustomerDisplayState {
	mode: DisplayMode;
	subtotal: number;
	tax: number;
	serviceFee: number;
	discount: number;
	tip: number;
	total: number;
	amountDue: number;
	cashPaid: number;
	chargedAmount: number;
	amountPaid: number;
	remaining: number;
	setPaymentSummary: (payload: PaymentSummaryPayload) => void;
	setCashDue: (amountDue: number) => void;
	setCashChange: (cashPaid: number, chargedAmount: number) => void;
	setPartialPaid: (amountPaid: number, remaining: number) => void;
	reset: () => void;
}

const initialState = {
	mode: "idle" as DisplayMode,
	subtotal: 0,
	tax: 0,
	serviceFee: 0,
	discount: 0,
	tip: 0,
	total: 0,
	amountDue: 0,
	cashPaid: 0,
	chargedAmount: 0,
	amountPaid: 0,
	remaining: 0,
};

const useCustomerDisplayStore = create<CustomerDisplayState>((set) => ({
	...initialState,
	setPaymentSummary: (payload) =>
		set({
			mode: "payment_summary",
			subtotal: payload.subtotal,
			tax: payload.tax,
			serviceFee: payload.serviceFee,
			discount: payload.discount,
			tip: payload.tip,
			total: payload.total,
		}),
	setCashDue: (amountDue) =>
		set({
			mode: "cash_due",
			amountDue,
		}),
	setCashChange: (cashPaid, chargedAmount) =>
		set({
			mode: "cash_change",
			cashPaid,
			chargedAmount,
		}),
	setPartialPaid: (amountPaid, remaining) =>
		set({
			mode: "partial_paid",
			amountPaid,
			remaining,
		}),
	reset: () => set(initialState),
}));

export default useCustomerDisplayStore;
