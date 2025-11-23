import type { Order, Location, Customer } from "@zorgo/universal/interfaces";
import type { Stripe, StripeElements } from "@stripe/stripe-js";
import { formatPhoneForStripe } from "../utils/phoneUtils";

export function createPaymentService(config?: { apiBaseUrl?: string }) {
	const apiBaseUrl =
		config?.apiBaseUrl ||
		(process.env.NODE_ENV === "development"
			? "http://localhost:4000"
			: "https://api.zorgotech.com");

	return {
		createPaymentIntent: async (
			order: Order,
			location: Location
		): Promise<string> => {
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
			};

			const response = await fetch(
				`${apiBaseUrl}/create-payment-intent`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						order: orderData,
					}),
				}
			);

			if (!response.ok) {
				const err = await response.json();
				throw new Error(err.error || `Server error: ${response.status}`);
			}

			const data = await response.json();
			return data.clientSecret;
		},

		loadStripeInstance: async (
			stripePublishableKey: string,
			stripeAccountId: string
		): Promise<Stripe | null> => {
			const { loadStripe } = await import("@stripe/stripe-js");
			return await loadStripe(stripePublishableKey, {
				stripeAccount: stripeAccountId,
			});
		},

		confirmPayment: async (
			stripe: Stripe,
			elements: StripeElements,
			clientSecret: string,
			returnUrl: string,
			customer: Customer
		): Promise<{ success: boolean; error?: string; paymentIntentId?: string }> => {
			const { error: submitError } = await elements.submit();

			if (submitError) {
				return {
					success: false,
					error: submitError.message,
				};
			}

			const { error } = await stripe.confirmPayment({
				elements,
				clientSecret,
				confirmParams: {
					return_url: returnUrl,
					payment_method_data: {
						billing_details: {
							name: `${customer.first_name} ${customer.last_name}`,
							email: customer.email,
							phone: formatPhoneForStripe(customer.phone),
						},
					},
				},
			});

			if (error) {
				return {
					success: false,
					error: error.message,
				};
			}

			const paymentIntent = await stripe.retrievePaymentIntent(clientSecret);
			
			return {
				success: true,
				paymentIntentId: paymentIntent.paymentIntent?.id,
			};
		},

		verifyPaymentStatus: (url: string | URL): { succeeded: boolean; amount?: number; paymentIntentId?: string; error?: string } => {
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
	};
}

