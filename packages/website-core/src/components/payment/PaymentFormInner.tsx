"use client";

import {
	PaymentElement,
	useStripe,
	useElements,
} from "@stripe/react-stripe-js";
import React from "react";
import { useLocation } from "../../hooks/useLocation";

export interface PaymentFormInnerProps {
	amount: number;
	returnUrlBase: string;
	onPaymentSubmit: (
		event: React.FormEvent<HTMLFormElement>,
		stripe: unknown,
		elements: unknown,
		returnUrl: string,
	) => Promise<{ success: boolean; error?: string }>;
	paymentElementOptions: {
		layout: "accordion";
		fields: {
			billingDetails: {
				name: "never";
				email: "never";
				phone: "never";
				address: "auto";
			};
		};
	};
	errorMessage: string | null;
	loading: boolean;
	formClassName?: string;
	buttonClassName?: string;
}

export function PaymentFormInner({
	amount,
	returnUrlBase,
	onPaymentSubmit,
	paymentElementOptions,
	errorMessage,
	loading,
	formClassName,
	buttonClassName,
}: PaymentFormInnerProps) {
	const stripe = useStripe();
	const elements = useElements();
	const { selectedLocation } = useLocation();

	const returnUrl = `${returnUrlBase}/payment-processed?amount=${amount}`;

	return (
		<form
			onSubmit={(e) => onPaymentSubmit(e, stripe, elements, returnUrl)}
			className={
				formClassName ??
				"grid h-fit space-y-4 p-4 rounded-2xl bg-white border border-gray-200"
			}>
			<div className="text-3xl text-center font-bold tracking-wide text-gray-900">
				Complete Your Payment
			</div>

			<PaymentElement options={paymentElementOptions} />
			{errorMessage && (
				<div className="text-red-500 text-sm">
					{errorMessage.split(" • ").map((message, index) => (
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
				disabled={loading}
				className={
					buttonClassName ??
					"w-full text-white text-[1.3rem] font-semibold text-center flex items-center justify-center rounded-2xl py-4 transition duration-200 bg-black hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
				}>
				{loading ? "Processing ..." : `Pay $${amount.toFixed(2)}`}
			</button>
		</form>
	);
}
