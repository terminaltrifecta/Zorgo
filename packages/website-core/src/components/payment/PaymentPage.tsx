"use client";

import React, { useEffect, type ReactNode } from "react";
import { Elements } from "@stripe/react-stripe-js";
import { usePayment } from "../../hooks/usePayment";
import { PaymentForm } from "./PaymentForm";
import { CartStore, LocationStore } from "@zorgo/universal/store";

export interface PaymentPageProps {
	/** Optional sidebar content (e.g. image, promo) shown next to the form on large screens */
	children?: ReactNode;
}

const defaultMessageInnerClassName =
	"w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center";

export function PaymentPage({
	children,
}: PaymentPageProps) {
	const {
		clientSecret,
		stripe,
		elementOptions,
		isLoading,
		error,
		isReady,
		startCheckout
	} = usePayment();

	// start checkout once they come to the page; never auto-retry after an error
	useEffect(() => {
		const workingOrder = CartStore.getState().workingOrder;
		const location = LocationStore.getState().selectedLocation;

		if (workingOrder.items.length > 0 && location && !clientSecret && !isLoading && !error) {
			startCheckout();
		}
	}, [clientSecret, isLoading, error, startCheckout]);

	if (isLoading) {
		return (
			<div className="flex justify-center bg-white min-h-[70dvh] p-4">
				<div className={defaultMessageInnerClassName}>
					Loading payment options...
				</div>
			</div>
		);
	}

	if (error) {
		return (
			<div className="flex justify-center bg-white min-h-[70dvh] p-4">
				<div className={`${defaultMessageInnerClassName} text-red-500`}>
					Error: {error}
				</div>
			</div>
		);
	}

	if (!isReady || !clientSecret || !elementOptions || !stripe) {
		return (
			<div className="flex justify-center bg-white min-h-[70dvh] p-4">
				<div className={defaultMessageInnerClassName}>
					Setting up payment...
				</div>
			</div>
		);
	}

	return (
		<div className="flex justify-center bg-white min-h-[70dvh] p-4">
			<div className="w-full max-w-6xl space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-6">
				<Elements stripe={stripe} options={elementOptions}>
					<PaymentForm />
				</Elements>
				{children != null && <div className="flex flex-col">{children}</div>}
			</div>
		</div>
	);
}
