"use client";

import React, { useEffect, useState } from "react";
import { StripeElementsOptions } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import CheckoutPage from "../components/CheckoutPage";
import Image from "next/image";
import { useCart, useLocation } from "@zorgo/website-core";
import { useZorgo } from "../components/ZorgoProvider";
import { calculateOrderTotal } from "@zorgo";

//ensures environmental variables are defined
if (process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY === undefined) {
	throw new Error("NEXT_PUBLIC_STRIPE_PUBLIC_KEY is not defined");
}

export default function PaymentPage() {
	const [clientSecret, setClientSecret] = useState("");
	const [stripePromise, setStripePromise] = useState<Promise<any> | null>(null);

	const zorgo = useZorgo();
	const { getOrder } = useCart();
	const { selectedLocation } = useLocation();
	const order = getOrder();
	const subtotal = calculateOrderTotal(order);
	const total = parseFloat(((subtotal / 100) * 1.06).toFixed(2));

	// Fetch connected account, create payment intent and initialise Stripe
	useEffect(() => {
		// Guard clause – ensure we have everything we need
		if (
			!order?.items?.length ||
			!selectedLocation?.location_id ||
			order?.time_requested === undefined
		)
			return;

		let isMounted = true;

		(async () => {
			try {
				// Use stripe_location_id from selected location, fallback to hardcoded for testing
				const stripeAccountId = (selectedLocation as any)?.stripe_location_id || "acct_1QsWjfFNnWO2txyN";

				if (!isMounted) return;

				// Load Stripe Promise (not awaited - Elements handles Promise)
				const stripe = zorgo.payment.loadStripePromise(
					process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY!,
					stripeAccountId
				);

				if (isMounted) {
					setStripePromise(stripe);
				}

				// Create the payment intent on the backend
				const orderData = {
					...order,
					location_id: selectedLocation.location_id,
					method_id: 2,
				};

				const clientSecret = await zorgo.payment.createPaymentIntent(
					orderData,
					selectedLocation
				);

				if (isMounted) {
					setClientSecret(clientSecret);
				}
			} catch (error) {
				console.error("Payment setup failed:", error);
			}
		})();

		return () => {
			isMounted = false;
		};
	}, [order, selectedLocation]);

	const elementOptions: StripeElementsOptions = {
		clientSecret,
		appearance: { theme: "flat" },
	};

	return (
		<div className="flex justify-center bg-white min-h-[70dvh] p-4">
			<div className="lg:w-[80dvw] space-x-4 space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2">
				{clientSecret && stripePromise ? (
					<Elements stripe={stripePromise} options={elementOptions}>
						<CheckoutPage amount={total} clientSecret={clientSecret} />
					</Elements>
				) : (
					<div className="w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center">
						Loading payment options...
					</div>
				)}

				<div className="">
					<Image
						src={"/static/assets/home/tacosdeal.jpeg"}
						alt=""
						className="img-fluid rounded-4 border border-5"
						width={1920}
						height={1080}
					/>
				</div>
			</div>
		</div>
	);
}
