"use client";

import { useEffect, useMemo, useRef } from "react";
import { loadStripe } from "@stripe/stripe-js";
import type { Stripe, StripeElementsOptions } from "@stripe/stripe-js";
import { PaymentStore } from "@zorgo/universal/store";
import { CartStore } from "@zorgo/universal/store";
import { calculateOrderTotal } from "@zorgo/universal/utils/priceUtils";
import { useZorgoContext } from "../components/ZorgoProvider";
import { useCart } from "./useCart";
import { useLocation } from "./useLocation";

export interface UsePaymentReturn {
	clientSecret: string | null;
	stripePromise: Promise<Stripe | null> | null;
	elementOptions: StripeElementsOptions | null;
	total: number;
	isLoading: boolean;
	error: string | null;
	isReady: boolean;
	handlePayment: () => Promise<void>;
	handlePaymentSubmit: (
		event: React.FormEvent<HTMLFormElement>,
		stripe: unknown,
		elements: unknown,
		returnUrl: string,
	) => Promise<{ success: boolean; error?: string }>;
	confirmPayment: (
		stripe: unknown,
		elements: unknown,
		returnUrl: string,
	) => Promise<{ success: boolean; error?: string }>;
	paymentElementOptions: {
		layout: "accordion";
		fields: {
			billingDetails: {
				name: "never";
				email: "never";
				phone: "never";
				address: "auto";
			};
		};
	};
	verifyPaymentStatus: (url: string | URL) => {
		succeeded: boolean;
		amount?: number;
		paymentIntentId?: string;
		error?: string;
	};
}

export interface UsePaymentConfig {
	methodId?: number;
	taxRate?: number;
	promoCode?: string;
}

export function usePayment(config?: UsePaymentConfig): UsePaymentReturn {
	const { apiKey } = useZorgoContext();
	const { getOrder } = useCart();
	const { selectedLocation } = useLocation();

	const clientSecret = PaymentStore((s) => s.clientSecret);
	const isLoading = PaymentStore((s) => s.isLoading);
	const error = PaymentStore((s) => s.error);
	const finalAmount = PaymentStore((s) => s.finalAmount);
	const store = PaymentStore.getState();

	const order = getOrder();
	const tipAmount = CartStore((state) => state.selectedTip) ?? 0;

	const stripePromise = useMemo(() => {
		const key = process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY;
		if (!key || !selectedLocation?.stripe_account_id) return null;
		return loadStripe(key, {
			stripeAccount: selectedLocation.stripe_account_id,
		});
	}, [selectedLocation?.stripe_account_id]);

	const taxRate = config?.taxRate ?? 0.06;
	const subtotalCents = calculateOrderTotal(order);
	const estimatedTotalCents = Math.floor(subtotalCents * (1 + taxRate));
	const total =
		finalAmount != null ? finalAmount / 100 : estimatedTotalCents / 100;

	const inFlightRef = useRef(false);

	async function handlePayment() {
		if (
			!order?.items?.length ||
			!selectedLocation?.location_id ||
			order?.time_requested === undefined
		) {
			return;
		}
		if (inFlightRef.current) return;
		inFlightRef.current = true;
		try {
			await store.handlePayment(
				{
					...order,
					location_id: selectedLocation.location_id,
					promo_code: config?.promoCode ?? order.promo_code ?? undefined,
				},
				selectedLocation,
				tipAmount,
				apiKey,
			);
		} finally {
			inFlightRef.current = false;
		}
	}

	useEffect(() => {
		handlePayment();
	}, [
		order?.items?.length,
		selectedLocation?.location_id,
		order?.time_requested,
		apiKey,
		tipAmount,
	]);

	const customer = order.customer;

	const elementOptions: StripeElementsOptions | null = clientSecret
		? ({
				clientSecret,
				appearance: { theme: "flat" },
				defaultValues: {
					billingDetails: {
						name:
							(customer.first_name ?? "") + " " + (customer.last_name ?? ""),
						email: customer.email,
						phone: customer.phone,
					},
				},
			} as StripeElementsOptions)
		: null;

	return {
		clientSecret,
		stripePromise,
		elementOptions,
		total,
		isLoading,
		error,
		isReady: !!(clientSecret && stripePromise),
		handlePayment: handlePayment,
		handlePaymentSubmit: async (event, stripe, elements, returnUrl) => {
			event.preventDefault();
			if (!clientSecret) return { success: false, error: "Payment not ready" };
			if (!stripe || !elements) {
				return { success: false, error: "Stripe not ready" };
			}
			const { error: submitError } = await (
				elements as { submit: () => Promise<{ error?: { message?: string } }> }
			).submit();
			if (submitError) {
				return {
					success: false,
					error: submitError.message ?? "Validation failed",
				};
			}
			return store.confirmPayment(
				stripe,
				elements,
				clientSecret,
				returnUrl,
				customer,
			);
		},
		confirmPayment: async (stripe, elements, returnUrl) => {
			if (!clientSecret) return { success: false, error: "No client secret" };
			const result = await store.confirmPayment(
				stripe,
				elements,
				clientSecret,
				returnUrl,
				customer,
			);
			return { success: result.success, error: result.error };
		},
		paymentElementOptions: {
			layout: "accordion" as const,
			fields: {
				billingDetails: {
					name: "never" as const,
					email: "never" as const,
					phone: "never" as const,
					address: "auto" as const,
				},
			},
		},
		verifyPaymentStatus: store.verifyPaymentStatus,
	};
}
