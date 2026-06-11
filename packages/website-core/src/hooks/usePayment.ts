// src/hooks/usePayment.ts
"use client";

import { useMemo } from "react";
import type { StripeElementsOptions } from "@stripe/stripe-js";
import { PaymentStore, CartStore, LocationStore, WebsiteCoreStore } from "@zorgo/universal/store";
import { useCart } from "./useCart";

export function usePayment() {
	const { getOrder } = useCart();

	const clientSecret = PaymentStore((s) => s.clientSecret);
	const intentType = PaymentStore((s) => s.intentType);
	const isLoading = PaymentStore((s) => s.isLoading);
	const error = PaymentStore((s) => s.error);
	const stripe = PaymentStore((s) => s.stripe);
	const order = getOrder();

	const elementOptions: StripeElementsOptions | null = clientSecret
		? ({
			clientSecret,
			appearance: { theme: "flat" },
			defaultValues: {
				billingDetails: {
					name:
						(order.customer.first_name ?? "") +
						" " +
						(order.customer.last_name ?? ""),
					email: order.customer.email,
					phone: order.customer.phone,
				},
			},
		} as StripeElementsOptions)
		: null;

	return {
		clientSecret,
		intentType,
		stripe,
		elementOptions,
		total: PaymentStore((s) => s.finalAmount),
		isLoading,
		error,
		isReady: !!(clientSecret && stripe),
		startCheckout: PaymentStore.getState().beginCheckout,
		submitPayment: PaymentStore.getState().confirmPayment,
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
		getReturnStatus: PaymentStore.getState().getReturnStatus,
		getReturnUrl: WebsiteCoreStore.getState().getSiteUrl,
	};
}

