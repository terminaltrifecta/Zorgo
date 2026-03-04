"use client";
import { useEffect, useRef, useState } from "react";
import { StripeElementsOptions } from "@stripe/stripe-js";
import { useZorgo } from "../components/ZorgoProvider";
import { useCart } from "./useCart";
import { useLocation } from "./useLocation";
import { calculateOrderTotal } from "../utils/priceUtils";
import { CartStore } from "@zorgo/universal/store";

export interface UsePaymentReturn {
	clientSecret: string | null;
	stripePromise: Promise<any> | null;
	elementOptions: StripeElementsOptions | null;
	total: number;
	isLoading: boolean;
	error: string | null;
	isReady: boolean; // true when both clientSecret and stripePromise are set
}

export interface UsePaymentConfig {
	methodId?: number; // Defaults to 2
	taxRate?: number; // Defaults to 0.06 (6%)
	promoCode?: string;
}

/**
 * Hook to handle payment setup: creates payment intent and loads Stripe instance
 * Returns everything needed to render Stripe Elements
 */
export function usePayment(config: UsePaymentConfig): UsePaymentReturn {
	const zorgo = useZorgo();
	const { getOrder } = useCart();
	const { selectedLocation } = useLocation();
	const order = getOrder();

	const [clientSecret, setClientSecret] = useState<string | null>(null);
	const [stripePromise, setStripePromise] = useState<Promise<any> | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [finalAmount, setFinalAmount] = useState<number | null>(null);

	const methodId = config.methodId ?? 2;
	const taxRate = config.taxRate ?? 0.06;
	const promoCode = config.promoCode;
	const tipAmount = CartStore((state) => state.selectedTip) || 0;

	const subtotal = calculateOrderTotal(order);
	const estimatedTotal = parseFloat(((subtotal / 100) * (1 + taxRate)).toFixed(2));
	const total = finalAmount !== null ? finalAmount / 100 : estimatedTotal;

	const createdOrderRef = useRef<number | null>(null);
	const inFlightRef = useRef(false);

	useEffect(() => {
		// Guard clause – ensure we have everything we need
		if (
			!order?.items?.length ||
			!selectedLocation?.location_id ||
			order?.time_requested === undefined
		) {
			setIsLoading(false);
			return;
		}

		if (inFlightRef.current) return;

		let isMounted = true;
		inFlightRef.current = true;
		setIsLoading(true);
		setError(null);

		(async () => {
			try {
				// Get Stripe account ID from location
				let stripeAccountId: string;
				console.log("selectedLocation", selectedLocation);
				try {
					stripeAccountId = await zorgo.payment.getStripeAccountIdForLocation(
						selectedLocation.location_id
					);
					console.log("stripeAccountId from db:", stripeAccountId);
				} catch (error: any) {
					throw new Error(`Location ${selectedLocation.location_id} has no Stripe account configured`);
				}

				const stripePublishableKey = zorgo.payment.getStripePublishableKey();

				if (!isMounted) return;

				const stripe = zorgo.payment.loadStripePromise(
					stripePublishableKey,
					stripeAccountId
				);

				if (isMounted) {
					setStripePromise(stripe);
				}

				// Step 1: Create order only once (guarded by createdOrderRef)
				let orderId = createdOrderRef.current;
				if (!orderId) {
					const orderData = {
						...order,
						location_id: selectedLocation.location_id,
						method_id: methodId,
						promo_code: promoCode ?? order.promo_code,
					};
					orderId = await zorgo.payment.createOrder(orderData, selectedLocation);
					createdOrderRef.current = orderId;
				}

				if (!isMounted) return;

				// Step 2: Create payment intent (safe to retry with the same orderId)
				const { clientSecret, amount } = await zorgo.payment.createPaymentIntentForOrder(
					orderId,
					tipAmount
				);

				if (isMounted) {
					setClientSecret(clientSecret);
					setFinalAmount(amount);
					setIsLoading(false);
				}
			} catch (err: any) {
				console.error("Payment setup failed:", err);
				if (isMounted) {
					setError(err.message || "Failed to setup payment");
					setIsLoading(false);
				}
			} finally {
				inFlightRef.current = false;
			}
		})();

		return () => {
			isMounted = false;
		};
	}, [order, selectedLocation, zorgo, methodId, promoCode]);

	const elementOptions: StripeElementsOptions | null =
		clientSecret
			? {
				clientSecret,
				appearance: { theme: "flat" },
				defaultValues: {
					billingDetails: {
						name: order.customer.first_name && order.customer.last_name
							? `${order.customer.first_name} ${order.customer.last_name}`
							: undefined,
						email: order.customer.email,
						phone: order.customer.phone
					}
				}
			} as any // Cast to any because Stripe types might be strict about exact shape or version mismatch
			: null;

	return {
		clientSecret,
		stripePromise,
		elementOptions,
		total,
		isLoading,
		error,
		isReady: !!(clientSecret && stripePromise),
	};
}

