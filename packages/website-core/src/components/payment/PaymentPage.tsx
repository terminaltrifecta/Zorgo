"use client";

import React, { useEffect, useState, type ReactNode } from "react";
import { Elements } from "@stripe/react-stripe-js";
import type { Stripe } from "@stripe/stripe-js";
import { usePayment } from "../../hooks/usePayment";
import { PaymentFormInner } from "./PaymentFormInner";
	

export interface PaymentPageProps {
	/** Tax rate (e.g. 0.06 for 6%). Default 0.06 */
	taxRate?: number;
	/** Order method ID. Default 2 (website) */
	methodId?: number;
	/** Base URL for payment return (e.g. "https://example.com"). Falls back to NEXT_PUBLIC_SITE_URL */
	returnUrlBase?: string;
	/** Optional sidebar content (e.g. image, promo) shown next to the form on large screens */
	children?: ReactNode;
	/** Class name for the outer container */
	className?: string;
	/** Class name for the form wrapper (inside Elements) */
	formClassName?: string;
	/** Class name for the submit button */
	buttonClassName?: string;
	/** Class name for the loading/error/setting-up message container */
	messageClassName?: string;
}

const defaultMessageClassName =
	"flex justify-center bg-white min-h-[70dvh] p-4";
const defaultMessageInnerClassName =
	"w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center";

export function PaymentPage({
	taxRate = 0.06,
	methodId = 2,
	returnUrlBase,
	children,
	className,
	formClassName,
	buttonClassName,
	messageClassName = defaultMessageClassName,
}: PaymentPageProps) {
	const {
		clientSecret,
		stripePromise,
		elementOptions,
		total,
		isLoading,
		error,
		isReady,
		handlePaymentSubmit,
		paymentElementOptions,
	} = usePayment({ methodId, taxRate });

	const [elementsReady, setElementsReady] = useState(false);

	useEffect(() => {
		if (stripePromise) {
			stripePromise
				.then(() => setElementsReady(true))
				.catch(() => setElementsReady(false));
		} else {
			setElementsReady(false);
		}
	}, [stripePromise]);

	const baseUrl =
		returnUrlBase ??
		(typeof process !== "undefined" ? process.env?.NEXT_PUBLIC_SITE_URL : undefined) ??
		"";

	if (isLoading) {
		return (
			<div className={messageClassName}>
				<div className={defaultMessageInnerClassName}>
					Loading payment options...
				</div>
			</div>
		);
	}

	if (error) {
		return (
			<div className={messageClassName}>
				<div
					className={`${defaultMessageInnerClassName} text-red-500`}
				>
					Error: {error}
				</div>
			</div>
		);
	}

	if (!isReady || !clientSecret || !elementOptions || !elementsReady) {
		return (
			<div className={messageClassName}>
				<div className={defaultMessageInnerClassName}>
					Setting up payment...
				</div>
			</div>
		);
	}

	return (
		<div
			className={
				className ??
				"flex justify-center bg-white min-h-[70dvh] p-4"
			}
		>
			<div className="w-full max-w-6xl space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-6">
				<Elements
					stripe={stripePromise as Promise<Stripe | null>}
					options={elementOptions}
				>
					<PaymentFormInner
						amount={total}
						returnUrlBase={baseUrl}
						onPaymentSubmit={handlePaymentSubmit}
						paymentElementOptions={paymentElementOptions}
						errorMessage={error}
						loading={isLoading}
						formClassName={formClassName}
						buttonClassName={buttonClassName}
					/>
				</Elements>
				{children != null && <div className="flex flex-col">{children}</div>}
			</div>
		</div>
	);
}
