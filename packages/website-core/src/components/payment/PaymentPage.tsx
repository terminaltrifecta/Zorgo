"use client";

import React, { useEffect, type ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { Elements } from "@stripe/react-stripe-js";
import {
	CheckoutToneProvider,
	useCheckoutToneStyles,
} from "../checkout/CheckoutToneContext";
import type { CheckoutTone } from "../checkout/checkoutToneStyles";
import { usePayment } from "@zorgo/universal/hooks/hooks";
import { PaymentForm } from "./PaymentForm";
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
	} = usePayment({ appearance: { theme: "flat" } });

	// One log per branch below, mirroring the render outcome so Cloudflare logs match what the user saw.
	useEffect(() => {
		if (isLoading) {
			logPaymentServerEvent("loading");
			return;
		}
		if (error) {
			logPaymentServerEvent("checkout_error", { error });
			return;
		}
		if (!clientSecret) {
			logPaymentServerEvent("session_expired", {});
			return;
		}
		if (!isReady || !elementOptions || !stripe) {
			logPaymentServerEvent("setup_incomplete", {
				isReady,
				hasElementOptions: !!elementOptions,
				hasStripe: !!stripe,
			});
			return;
		}
		logPaymentServerEvent("ready", { intentType });
	}, [isLoading, error, isReady, clientSecret, elementOptions, stripe, intentType]);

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

	// Checkout is started by the cart's submit, so arriving here without an intent means the
	// session is gone (direct link, or a reload — PaymentStore is memory-only by design).
	if (!clientSecret) {
		return (
			<div className={t.paymentShell}>
				<div className={t.paymentMessageError}>
					Payment session expired. Please restart your order.
				</div>
			</div>
		);
	}

	if (!isReady || !elementOptions || !stripe) {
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
