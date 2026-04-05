"use client";

import {
	PaymentElement,
	useStripe,
	useElements,
} from "@stripe/react-stripe-js";
import React from "react";
import { useLocation } from "@zorgo-website-core";

export default function CheckoutPage({
	amount,
	clientSecret,
	onPaymentSubmit,
	paymentElementOptions,
	errorMessage,
	loading,
}: {
	amount: number;
	clientSecret: string;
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
}) {
	const stripe = useStripe();
	const elements = useElements();
	const { selectedLocation } = useLocation();

	const baseUrl =
		process.env.NEXT_PUBLIC_SITE_URL ?? "https://amigosstreettacos.net";

	return (
		<form
			onSubmit={(e) =>
				onPaymentSubmit(
					e,
					stripe,
					elements,
					`${baseUrl}/payment-processed?amount=${amount}`,
				)
			}
			className="grid h-fit space-y-4 p-4 rounded-2xl bg-amigoswhite"
		>
			<div className="text-3xl text-center font-bold tracking-wide">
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

			<div className="text-lg">
				This order will be placed at the {selectedLocation?.name} location.
				If you would like to change this, go back to the menu and refresh the
				site.
			</div>

			<button
				type="submit"
				disabled={loading}
				className="text-amigoswhite text-[1.3rem] font-semibold text-center flex items-center justify-center rounded-2xl max-h-32 transition duration-200 bg-amigosblack hover:text-amigosblack hover:bg-amigoswhite hover:shadow-md"
			>
				<div className="flex items-center justify-center p-4">
					{loading ? "Processing ..." : `Pay $${amount.toFixed(2)}`}
				</div>
			</button>
		</form>
	);
}
