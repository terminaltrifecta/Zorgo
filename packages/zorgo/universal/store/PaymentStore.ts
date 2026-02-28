import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { Order, Location, Customer } from "../interfaces";
import { API_BASE_URL } from "../constants";
import { formatPhoneForStripe } from "../utils/misc";

export interface PaymentState {
	clientSecret: string | null;
	isLoading: boolean;
	error: string | null;
	orderId: number | null;
	finalAmount: number | null;

	createOrder: (
		order: Order,
		location: Location,
		apiKey: string,
	) => Promise<number>;
	createPaymentIntentForOrder: (
		orderId: number,
		tipAmount: number | undefined,
		apiKey: string,
	) => Promise<{ clientSecret: string; amount: number }>;
	confirmPayment: (
		stripe: unknown,
		elements: unknown,
		clientSecret: string,
		returnUrl: string,
		customer: Customer,
	) => Promise<{ success: boolean; error?: string; paymentIntentId?: string }>;
	verifyPaymentStatus: (url: string | URL) => {
		succeeded: boolean;
		amount?: number;
		paymentIntentId?: string;
		error?: string;
	};
	handlePayment: (
		order: Order,
		location: Location,
		tipAmount: number | undefined,
		apiKey: string,
	) => Promise<void>;
	reset: () => void;
}

const initialState = {
	clientSecret: null as string | null,
	isLoading: false,
	error: null as string | null,
	orderId: null as number | null,
	finalAmount: null as number | null,
};

const PaymentStore = create<PaymentState>()(
	devtools(
		(set, get) => ({
			...initialState,

			createOrder: async (order: Order, location: Location, apiKey: string) => {
				if (
					!order?.items?.length ||
					!location?.location_id ||
					order?.time_requested === undefined
				) {
					throw new Error("Order, location, and time_requested are required");
				}

				const orderData = {
					...order,
					location_id: location.location_id,
					method_id: 2, // website
				};

				const response = await fetch(`${API_BASE_URL}/create-order`, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"X-Zorgo-Api-Key": apiKey,
					},
					body: JSON.stringify({ order: orderData }),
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
				apiKey: string,
			) => {
				const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"X-Zorgo-Api-Key": apiKey,
					},
					body: JSON.stringify({ orderId, tipAmount }),
				});

				if (!response.ok) {
					const err = await response.json();
					throw new Error(err.error || `Server error: ${response.status}`);
				}

				const data = await response.json();
				const amount = data.charges?.total ?? data.amount ?? 0;
				return {
					clientSecret: data.clientSecret,
					amount,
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
								billing_details: {
									name?: string;
									email?: string;
									phone?: string;
								};
							};
						};
					}) => Promise<{ error?: { message?: string } }>;
					retrievePaymentIntent: (
						clientSecret: string,
					) => Promise<{ paymentIntent?: { id?: string } }>;
				};

				const { error } = await stripeInstance.confirmPayment({
					elements,
					clientSecret,
					confirmParams: {
						return_url: returnUrl,
						payment_method_data: {
							billing_details: {
								name:
									`${customer.first_name} ${customer.last_name}`.trim() ||
									undefined,
								email: customer.email,
								phone: formatPhoneForStripe(customer.phone),
							},
						},
					},
				});

				if (error) {
					return { success: false, error: error.message };
				}

				const paymentIntent = await stripeInstance.retrievePaymentIntent(
					clientSecret,
				);
				return {
					success: true,
					paymentIntentId: paymentIntent.paymentIntent?.id,
				};
			},

			verifyPaymentStatus: (url: string | URL) => {
				const urlObj = typeof url === "string" ? new URL(url) : url;
				const redirectStatus = urlObj.searchParams.get("redirect_status");
				const paymentIntent = urlObj.searchParams.get("payment_intent");
				const amount = urlObj.searchParams.get("amount");

				if (!redirectStatus) {
					return {
						succeeded: false,
						error: "No payment status found in URL",
					};
				}

				if (redirectStatus === "succeeded") {
					return {
						succeeded: true,
						amount: amount ? parseFloat(amount) : undefined,
						paymentIntentId: paymentIntent || undefined,
					};
				}

				return {
					succeeded: false,
					error: `Payment ${redirectStatus}`,
					paymentIntentId: paymentIntent || undefined,
				};
			},

			handlePayment: async (
				order: Order,
				location: Location,
				tipAmount: number | undefined,
				apiKey: string,
			) => {
				set({
					isLoading: true,
					error: null,
				});

				try {
					const orderId = await get().createOrder(order, location, apiKey);

					const { clientSecret, amount } =
						await get().createPaymentIntentForOrder(orderId, tipAmount, apiKey);

					set({
						clientSecret,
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
				}
			},

			reset: () => set(initialState),
		}),
		{ name: "PaymentStore" },
	),
);

export default PaymentStore;
