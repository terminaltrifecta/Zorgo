"use client";

import {
	PaymentElement,
	useStripe,
	useElements,
} from "@stripe/react-stripe-js";
import React from "react";
import { twMerge } from "tailwind-merge";
import { useCheckoutToneStyles } from "../checkout/CheckoutToneContext";
import { useLocation } from "../../hooks/useLocation";
import { usePayment } from "@zorgo/universal/hooks/hooks";
import { CartStore } from "@zorgo/universal/store";
import { logPaymentServerEvent } from "../../utils/paymentServerLog";

export function PaymentForm() {
	const t = useCheckoutToneStyles();
	const stripe = useStripe();
	const elements = useElements();
	const { selectedLocation } = useLocation();
	const {
		total,
		intentType,
		submitPayment,
		paymentElementOptions,
		error,
		isLoading,
		clientSecret,
		getReturnUrl,
	} = usePayment();

	const isCatering = intentType === "setup_intent";

	const handlePaymentSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!stripe || !elements || !clientSecret) return;

		const { error: submitError } = await elements.submit();
		if (submitError) {
			logPaymentServerEvent("elements_submit_failed", { error: submitError.message });
			return;
		}

		const returnUrl = `${getReturnUrl()}/payment-processed?amount=${total ?? 0}`;
		const customer = CartStore.getState().workingOrder.customer;
		const result = await submitPayment(stripe, elements, clientSecret, returnUrl, customer);
		if (!result.success) {
			logPaymentServerEvent("confirm_payment_failed", { error: result.error, intentType });
		}
	};
	return (
		<form onSubmit={handlePaymentSubmit} className={twMerge(t.paymentForm, "flex flex-col h-full")}>
			<div className={t.paymentFormTitle}>Complete Your Payment</div>

			<PaymentElement options={paymentElementOptions} />

			{error && (
				<div className={t.paymentErrorLine}>
					{error.split(" • ").map((message, index) => (
						<div key={index}>• {message}</div>
					))}
				</div>
			)}

			{isCatering && (
				<div className={t.paymentFormHint}>
					Your card will be saved securely; you won&apos;t be charged until a staff member confirms your catering order.
				</div>
			)}

			<div className={t.paymentFormHint}>
				This order will be placed at the {selectedLocation?.name} location. If
				you would like to change this, go back to the menu and refresh the site.
			</div>

			<div className="sticky bottom-0 z-10 bg-inherit pt-2 pb-4 lg:static lg:pt-0 lg:pb-0">
				<button
					type="submit"
					disabled={isLoading}
					className={isLoading ? t.paymentSubmitOff : t.paymentSubmitOn}
					aria-busy={isLoading}
				>
					{isLoading
						? "Processing ..."
						: isCatering
							? "Save card & submit request"
							: `Pay $${((total ?? 0) / 100).toFixed(2)}`}
				</button>
			</div>
		</form>
	);
}
