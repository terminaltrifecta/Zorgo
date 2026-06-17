"use client";

import React, { useEffect, type ReactNode } from "react";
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
}

function PaymentPageContent({ children }: { children?: ReactNode }) {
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

	useEffect(() => {
		PaymentStore.getState().reset();
	}, []);

	useEffect(() => {
		const workingOrder = CartStore.getState().workingOrder;
		const location = LocationStore.getState().selectedLocation;

		if (
			workingOrder.items.length > 0 &&
			location &&
			!clientSecret &&
			!isLoading &&
			!error
		) {
			startCheckout();
		}
	}, [clientSecret, isLoading, error, startCheckout]);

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
				<div className={t.paymentGrid}>
					<Elements stripe={stripe} options={elementOptions}>
						<PaymentForm />
					</Elements>
					<div className="flex flex-col">{children}</div>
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

export function PaymentPage({ children, tone = "light" }: PaymentPageProps) {
	const isDark = tone === "dark";
	return (
		<CheckoutToneProvider isDark={isDark}>
			<PaymentPageContent children={children} />
		</CheckoutToneProvider>
	);
}
