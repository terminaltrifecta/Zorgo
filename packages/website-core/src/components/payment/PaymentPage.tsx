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
import { logPaymentServerEvent } from "../../utils/paymentServerLog";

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
		intentType,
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
		PaymentStore.setState({ clientSecret: null, intentType: null, error: null, isLoading: false, finalAmount: null });
	}, []);

	useEffect(() => {
		if (hasItems && selectedLocation && !clientSecret && !isLoading && !error) {
			logPaymentServerEvent("checkout_start_triggered", { locationId: selectedLocation.location_id });
			startCheckout();
		}
	}, [hasItems, selectedLocation, clientSecret, isLoading, error, startCheckout]);

	// One log per branch below, mirroring the render outcome so Cloudflare logs match what the user saw.
	useEffect(() => {
		if (!hasItems && !isLoading && !clientSecret) {
			logPaymentServerEvent("session_expired", { hasItems, hasLocation: !!selectedLocation });
			return;
		}
		if (isLoading) {
			logPaymentServerEvent("loading");
			return;
		}
		if (error) {
			logPaymentServerEvent("checkout_error", { error });
			return;
		}
		if (!isReady || !clientSecret || !elementOptions || !stripe) {
			logPaymentServerEvent("setup_incomplete", {
				isReady,
				hasClientSecret: !!clientSecret,
				hasElementOptions: !!elementOptions,
				hasStripe: !!stripe,
			});
			return;
		}
		logPaymentServerEvent("ready", { intentType });
	}, [hasItems, selectedLocation, isLoading, error, isReady, clientSecret, elementOptions, stripe, intentType]);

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
					<div>
						<Elements stripe={stripe} options={elementOptions}>
							<PaymentForm />
						</Elements>
					</div>
					<div className={twMerge("flex flex-col", reverseOrder && "order-first lg:sticky lg:top-[12vh] lg:self-start")}>{children}</div>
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
