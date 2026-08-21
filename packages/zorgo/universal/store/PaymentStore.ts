import { loadStripe, Stripe } from "@stripe/stripe-js";
import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { Order, Location, Customer } from "../interfaces";
import { formatPhoneForStripe } from "../utils/misc";
import { apiFetch } from "../utils/api";
import { CartStore, LocationStore } from "./";
import websiteCoreStore from "./WebsiteCoreStore";


export interface PaymentState {
	logLevel: number;
	stripe?: Stripe;
	clientSecret: string | null;
	intentType: "payment_intent" | "setup_intent" | null;
	isLoading: boolean;
	error: string | null;
	orderId: number | null;
	finalAmount: number | null;

	start: () => void;
	createOrder: (
		order: Order,
		location: Location,
	) => Promise<number>;
	createPaymentIntentForOrder: (
		orderId: number,
		tipAmount: number | undefined,
		deliveryFeeCents?: number,
	) => Promise<{ clientSecret: string; amount: number; intentType: "payment_intent" | "setup_intent" }>;
	confirmPayment: (
		stripe: unknown,
		elements: unknown,
		clientSecret: string,
		returnUrl: string,
		customer: Customer,
	) => Promise<{ success: boolean; error?: string; paymentIntentId?: string }>;
	getReturnStatus: (url: string | URL) => {
		succeeded: boolean;
		amount?: number;
		paymentIntentId?: string;
		error?: string;
	};
	beginCheckout: () => Promise<void>;
	reset: () => void;
}

const initialState = {
	logLevel: 1,
	clientSecret: null as string | null,
	intentType: null as "payment_intent" | "setup_intent" | null,
	isLoading: false,
	error: null as string | null,
	orderId: null as number | null,
	finalAmount: null as number | null,
};

// Outside the store so PaymentStore.reset() cannot clear it.
// Prevents double order creation when React StrictMode unmounts/remounts the payment page
// mid-flight and the mount reset clears isLoading before the first beginCheckout finishes.
let beginCheckoutInFlight = false;

const PaymentStore = create<PaymentState>()(
	devtools(
		(set, get) => ({
			...initialState,

			start: async () => {
				const selectedLocation = LocationStore.getState().selectedLocation;
				const key = process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY;

				// Stripe.js must be scoped to the same account the intent was minted on. Locations
				// carry live-mode account ids, which have no test-mode connection, so a local run
				// needs both halves pinned to a test-connected account — this is the client half
				// of the dev override in create-payment-intent.ts. Unset outside local dev.
				const account =
					process.env.NEXT_PUBLIC_STRIPE_ACCOUNT_OVERRIDE || selectedLocation?.stripe_account_id;

				if (!key || !account) return null;

				const stripe = await loadStripe(key, { stripeAccount: account });

				if (!stripe) {
					if (get().logLevel <= 3) console.error("Failed to load Stripe");
					return;
				}

				set({ stripe });
			},

			createOrder: async (order: Order, location: Location) => {
				if (
					!order?.items?.length ||
					!location?.location_id
				) {
					throw new Error("Order, location, and time_requested are required");
				}

				const orderData = {
					...order,
					method_id: 2, // website
					location_id: location.location_id
				};

				const { franchiseId } = websiteCoreStore.getState().config;
				const response = await apiFetch(`/create-order`, {
					method: "POST",
					body: JSON.stringify({
						order: orderData,
						anonymous_id: websiteCoreStore.getState().getAnonymousId(),
						franchise_id: franchiseId ? String(franchiseId) : undefined,
					}),
				});

				if (!response.ok) {
					const err = await response.json();
					throw new Error(err.error || `Server error: ${response.status}`);
				}

				const data = await response.json();
				return data.orderId;
			},

		createPaymentIntentForOrder: async (
			orderId: number,
			tipAmount: number | undefined,
			deliveryFeeCents?: number,
		) => {
			const response = await apiFetch(`/create-payment-intent`, {
				method: "POST",
				body: JSON.stringify({ orderId, tipAmount, deliveryFeeCents: deliveryFeeCents || 0 }),
			});

				if (!response.ok) {
					const err = await response.json();
					throw new Error(err.error || `Server error: ${response.status}`);
				}

				const data = await response.json();
				const amount = data.charges?.total ?? data.amount ?? 0;
				const intentType: "payment_intent" | "setup_intent" = data.type === "setup_intent" ? "setup_intent" : "payment_intent";
				return {
					clientSecret: data.clientSecret,
					amount,
					intentType,
				};
			},

			confirmPayment: async (
				stripe: unknown,
				elements: unknown,
				clientSecret: string,
				returnUrl: string,
				customer: Customer,
			) => {
				const stripeInstance = stripe as {
					confirmPayment: (params: {
						elements: unknown;
						clientSecret: string;
						confirmParams: {
							return_url: string;
							payment_method_data: {
								billing_details: { name?: string; email?: string; phone?: string };
							};
						};
					}) => Promise<{ error?: { message?: string } }>;
					confirmSetup: (params: {
						elements: unknown;
						clientSecret: string;
						confirmParams: {
							return_url: string;
							payment_method_data: {
								billing_details: { name?: string; email?: string; phone?: string };
							};
						};
					}) => Promise<{ error?: { message?: string } }>;
					retrievePaymentIntent: (clientSecret: string) => Promise<{ paymentIntent?: { id?: string } }>;
				};

				const billingDetails = {
					name: `${customer.first_name} ${customer.last_name}`.trim() || undefined,
					email: customer.email,
					phone: formatPhoneForStripe(customer.phone),
				};

				const intentType = get().intentType;
				const confirmParams = { return_url: returnUrl, payment_method_data: { billing_details: billingDetails } };

				let error: { message?: string } | undefined;

				if (intentType === "setup_intent") {
					({ error } = await stripeInstance.confirmSetup({ elements, clientSecret, confirmParams }));
				} else {
					({ error } = await stripeInstance.confirmPayment({ elements, clientSecret, confirmParams }));
				}

				if (error) {
					return { success: false, error: error.message };
				}

				if (intentType !== "setup_intent") {
					const paymentIntent = await stripeInstance.retrievePaymentIntent(clientSecret);
					return { success: true, paymentIntentId: paymentIntent.paymentIntent?.id };
				}

				return { success: true };
			},

			getReturnStatus: (url: string | URL) => {
				const urlObj = typeof url === "string" ? new URL(url) : url;
				const redirectStatus = urlObj.searchParams.get("redirect_status");
				const intentId =
					urlObj.searchParams.get("payment_intent") ??
					urlObj.searchParams.get("setup_intent") ??
					undefined;
				const amount = urlObj.searchParams.get("amount");

				if (!redirectStatus) {
					return { succeeded: false, error: "No payment status found in URL" };
				}

				if (redirectStatus === "succeeded") {
					return {
						succeeded: true,
						amount: amount ? parseFloat(amount) : undefined,
						paymentIntentId: intentId,
					};
				}

				return {
					succeeded: false,
					error: `Payment ${redirectStatus}`,
					paymentIntentId: intentId,
				};
			},

			beginCheckout: async (
			) => {
				if (get().isLoading || beginCheckoutInFlight) {
					return;
				}
				beginCheckoutInFlight = true;
				set({
					isLoading: true,
					error: null,
				});

				try {
					const order = CartStore.getState().workingOrder;
					const location = LocationStore.getState().selectedLocation;
					const tipAmount = CartStore.getState().selectedTip ?? 0;
					const deliveryFeeCents = CartStore.getState().deliveryFeeCents ?? 0;

					if (!location) {
						throw new Error("Cannot start checkout without a selected location");
					}

					if (!order) {
						throw new Error("Cannot start checkout without a working order");
					}

					// Reuse an existing order if the payment intent step previously failed.
					// This prevents a new DB order row from being created on every retry.
					let orderId = get().orderId;
					if (!orderId) {
						orderId = await get().createOrder(order, location);
						// Persist immediately so a payment-intent failure doesn't lose track of it.
						set({ orderId });
					}

					const { clientSecret, amount, intentType } =
						await get().createPaymentIntentForOrder(orderId, tipAmount, deliveryFeeCents);

					set({
						clientSecret,
						intentType,
						orderId,
						finalAmount: amount,
						isLoading: false,
						error: null,
					});
				} catch (err: unknown) {
					const message =
						err instanceof Error ? err.message : "Failed to setup payment";
					set({
						isLoading: false,
						error: message,
					});
					throw err;
				} finally {
					beginCheckoutInFlight = false;
				}
			},

			reset: () => set(initialState),
		}),
		{ name: "PaymentStore" },
	),
);

export default PaymentStore;
