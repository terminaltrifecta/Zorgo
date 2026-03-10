// src/components/payment/PaymentForm.tsx

"use client";

import {
	PaymentElement,
	useStripe,
	useElements,
} from "@stripe/react-stripe-js";
import React from "react";
import { useLocation } from "../../hooks/useLocation";
import { usePayment } from "../../hooks/usePayment";
import { CartStore } from "@zorgo/universal/store";

export function PaymentForm() {
	const stripe = useStripe();
	const elements = useElements();
	const { selectedLocation } = useLocation();
	const {
		total,
		submitPayment,
		paymentElementOptions,
		error,
		isLoading,
		clientSecret,
		getReturnUrl,
	} = usePayment();

	const handlePaymentSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!stripe || !elements || !clientSecret) return;

		const { error: submitError } = await elements.submit();
		if (submitError) return;

		const returnUrl = `${getReturnUrl()}/payment-processed?amount=${total ?? 0}`;
		const customer = CartStore.getState().workingOrder.customer;
		await submitPayment(stripe, elements, clientSecret, returnUrl, customer);
	};
	return (
		<form
			onSubmit={handlePaymentSubmit}
			className="grid h-fit space-y-4 p-4 rounded-2xl bg-white border border-gray-200">
			<div className="text-3xl text-center font-bold tracking-wide text-gray-900">
				Complete Your Payment
			</div>

			<PaymentElement options={paymentElementOptions} />

			{error && (
				<div className="text-red-500 text-sm">
					{error.split(" • ").map((message, index) => (
						<div key={index}>• {message}</div>
					))}
				</div>
			)}

			<div className="text-lg text-gray-600">
				This order will be placed at the {selectedLocation?.name} location. If
				you would like to change this, go back to the menu and refresh the site.
			</div>

			<button
				type="submit"
				disabled={isLoading}
				className="w-full text-white text-[1.3rem] font-semibold text-center flex items-center justify-center rounded-2xl py-4 transition duration-200 bg-black hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed">
				{isLoading ? "Processing ..." : `Pay $${((total ?? 0) / 100).toFixed(2)}`}
			</button>
		</form>
	);
}

