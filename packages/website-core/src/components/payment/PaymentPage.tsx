"use client";

import React, { useEffect, type ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { Elements } from "@stripe/react-stripe-js";
import {
	CheckoutToneProvider,
	useCheckoutToneStyles,
} from "../checkout/CheckoutToneContext";
import type { CheckoutTone } from "../checkout/checkoutToneStyles";
import { usePayment } from "../../hooks/usePayment";
import { PaymentForm } from "./PaymentForm";
import { CartStore, LocationStore, PaymentStore } from "@zorgo/universal/store";

export interface PaymentPageProps {
	/** Optional sidebar content (e.g. image, promo) shown next to the form on large screens */
	children?: ReactNode;
	/** Default `light` preserves existing styling for other sites. */
	tone?: CheckoutTone;
	/** When true, renders children before PaymentForm in DOM order (first on mobile stack, left column on desktop). */
	reverseOrder?: boolean;
}

function PaymentPageContent({ children, reverseOrder }: { children?: ReactNode; reverseOrder?: boolean }) {
	const t = useCheckoutToneStyles();
	const {
		clientSecret,
		stripe,
		elementOptions,
		isLoading,
		error,
		isReady,
		startCheckout,
	} = usePayment();

	// Reactive so the effect re-fires if location/items arrive after mount (async initialize race)
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const hasItems = CartStore((s) => s.workingOrder.items.length > 0);

	useEffect(() => {
		PaymentStore.getState().reset();
	}, []);

	useEffect(() => {
		if (hasItems && selectedLocation && !clientSecret && !isLoading && !error) {
			startCheckout();
		}
	}, [hasItems, selectedLocation, clientSecret, isLoading, error, startCheckout]);


	useEffect(() => {
		let error: string[] = [];

		if (!isReady) error.push("not ready");
		if (!clientSecret) error.push("no client secret");
		if (!elementOptions) error.push("no element options");
		if (!stripe) error.push("no stripe");

		console.log("DEBUGGING: " + error.join(", "));
	}, [isReady, clientSecret, elementOptions, stripe]);


	if (!hasItems && !isLoading && !clientSecret) {
		return (
			<div className={t.paymentShell}>
				<div className={t.paymentMessageError}>
					Payment session expired. Please restart your order.
				</div>
			</div>
		);
	}

	if (isLoading) {
		return (
			<div className={t.paymentShell}>
				<div className={t.paymentMessage}>Loading payment options...</div>
			</div>
		);
	}

	if (error) {
		return (
			<div className={t.paymentShell}>
				<div className={t.paymentMessageError}>Error: {error}</div>
			</div>
		);
	}

	if (!isReady || !clientSecret || !elementOptions || !stripe) {
		return (
			<div className={t.paymentShell}>
				<div className={t.paymentMessage}>Setting up payment...</div>
			</div>
		);
	}

	const hasChildren = children != null;
	return (
		<div className={t.paymentShell}>
			{hasChildren ? (
				<div className={twMerge(t.paymentGrid, reverseOrder && "flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6")}>
					<div className="h-full">
						<Elements stripe={stripe} options={elementOptions}>
							<PaymentForm />
						</Elements>
					</div>
					<div className={twMerge("flex flex-col h-full", reverseOrder && "order-first")}>{children}</div>
				</div>
			) : (
				<div className="w-full max-w-xl">
					<Elements stripe={stripe} options={elementOptions}>
						<PaymentForm />
					</Elements>
				</div>
			)}
		</div>
	);
}

export function PaymentPage({ children, tone = "light", reverseOrder }: PaymentPageProps) {
	const isDark = tone === "dark";
	return (
		<CheckoutToneProvider isDark={isDark}>
			<PaymentPageContent reverseOrder={reverseOrder}>{children}</PaymentPageContent>
		</CheckoutToneProvider>
	);
}
