import { create } from "zustand";
import type { PaymentFailureDetails } from "@zorgo/native/store/StripeStore";

export type PaymentOutcome =
	| { kind: "paid" }
	| { kind: "change_due"; change: number }
	| { kind: "balance_due" }
	| { kind: "declined"; failure: PaymentFailureDetails | null };

export type PaymentStep =
	| { step: "main" }
	| { step: "split_amount" }
	| { step: "pick_payment_type"; splitAmount: number }
	| { step: "tip"; splitAmount?: number }
	| { step: "cash_tender"; splitAmount?: number }
	| {
		step: "collecting";
		clientSecret: string;
		displayAmount: number;
		tipCents: number;
		remainingAfter: number;
	}
	| { step: "outcome"; outcome: PaymentOutcome };

export interface PaymentBalance {
	total: number;
	paid: number;
	remaining: number;
}

interface PaymentViewState {
	flow: PaymentStep;
	balance: PaymentBalance | null;
	setFlow: (flow: PaymentStep) => void;
	setBalance: (balance: PaymentBalance) => void;
	reset: () => void;
}

// Lives outside the payment screen so the customer-facing display can render the
// same step and amounts — it mounts in the root layout, not under this route.
const usePaymentViewStore = create<PaymentViewState>((set) => ({
	flow: { step: "main" },
	balance: null,
	setFlow: (flow) => set({ flow }),
	setBalance: (balance) => set({ balance }),
	reset: () => set({ flow: { step: "main" }, balance: null }),
}));

export default usePaymentViewStore;
