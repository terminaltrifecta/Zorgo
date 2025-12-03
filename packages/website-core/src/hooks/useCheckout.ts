import { useState } from "react";
import { useCart } from "./useCart";
import { useLocation } from "./useLocation";

export interface UseCheckoutReturn {
	handleSubmit: (event: React.FormEvent<HTMLFormElement>, returnUrl: string, clientSecret: string) => Promise<void>;
	errorMessage: string | null;
	loading: boolean;
	paymentElementOptions: {
		layout: "accordion";
		fields: {
			billingDetails: {
				name: "never" | "auto";
				email: "never" | "auto";
                phone?: "never" | "auto";
                address?: "never" | "auto";
			};
		};
	};
}

export interface UseCheckoutParams {
	stripe: any; // ReturnType<typeof useStripe> - using any to avoid version mismatch issues
	elements: any; // ReturnType<typeof useElements> - using any to avoid version mismatch issues
}

/**
 * Hook to handle checkout submission and payment confirmation
 * Handles form submission, validation, and Stripe payment confirmation
 * 
 * @param stripe - Stripe instance from useStripe() hook
 * @param elements - Stripe Elements instance from useElements() hook
 */
export function useCheckout({ stripe, elements }: UseCheckoutParams): UseCheckoutReturn {
	const { getOrder } = useCart();
	const { selectedLocation } = useLocation();

	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	const order = getOrder();
	const customer = order.customer;
	const location = selectedLocation;

	const paymentElementOptions = {
		layout: "accordion" as const,
		fields: {
			billingDetails: {
				name: "never" as const,
				email: "never" as const,
                phone: "never" as const,
                address: "auto" as const
			},
		},
	};

	const formatPhoneForStripe = (phone: string): string => {
		// If 11 digits, assume it already has country code (+1)
		// Otherwise, add +1 for US
		return phone.length === 11 ? `+${phone}` : `+1${phone}`;
	};

	const handleSubmit = async (
		event: React.FormEvent<HTMLFormElement>,
		returnUrl: string,
		providedClientSecret?: string
	): Promise<void> => {
		event.preventDefault();
		setLoading(true);
		setErrorMessage(null);

		if (!stripe || !elements) {
			setErrorMessage("Stripe is not initialized");
			setLoading(false);
			return;
		}

		// Validate form
		const { error: submitError } = await elements.submit();

		if (submitError) {
			setErrorMessage(submitError.message);
			setLoading(false);
			return;
		}

		if (!providedClientSecret) {
			setErrorMessage("Client secret is required");
			setLoading(false);
			return;
		}

		// Confirm payment
		const { error } = await stripe.confirmPayment({
			elements,
			clientSecret: providedClientSecret,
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
			setErrorMessage(error.message);
		}

		setLoading(false);
	};

	return {
		handleSubmit,
		errorMessage,
		loading,
		paymentElementOptions,
	};
}

