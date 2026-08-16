"use client";

import { useState } from "react";
import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { DynamicFormShell, SubmitButton } from "@zorgo/universal/components/Form";
import { useCustomer, usePayment } from "@zorgo/universal/hooks/hooks";
import { cn, money } from "../ItemForm/classes";
import { CheckoutSteps } from "./CheckoutSteps";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** Step 2: the Stripe payment element. Must be rendered inside `<Elements>`. */
export function PaymentStep({
	slots = CHECKOUT_FORM_SLOTS,
	checkoutHref = "/checkout",
}: {
	slots?: CheckoutFormSlots;
	checkoutHref?: string;
}) {
	const stripe = useStripe();
	const elements = useElements();
	const {
		total,
		clientSecret,
		submitPayment,
		paymentElementOptions,
		getReturnUrl,
		resetCheckout,
	} = usePayment();
	const { customer } = useCustomer();
	const [submitError, setSubmitError] = useState<string | undefined>();

	const handleSubmit = async () => {
		if (!stripe || !elements || !clientSecret) return;

		const { error } = await elements.submit();
		if (error) {
			setSubmitError(error.message ?? "Please check your card details.");
			throw error;
		}

		const returnUrl = `${getReturnUrl()}${checkoutHref.startsWith("/") ? checkoutHref : `/${checkoutHref}`}`;
		const result = await submitPayment(
			stripe,
			elements,
			clientSecret,
			returnUrl,
			customer,
		);
		if (!result.success) setSubmitError(result.error);
	};

	return (
		<div className={slots.stepSection}>
			<CheckoutSteps current={2} slots={slots} />

			<DynamicFormShell onSubmit={handleSubmit} className={slots.form}>
				<div className={cn(slots.paymentSurface, slots.surface)}>
					<PaymentElement options={paymentElementOptions} />
				</div>

				{submitError && (
					<p className={slots.submitError}>{submitError}</p>
				)}

				<div className={slots.formActions}>
					<button
						type="button"
						onClick={resetCheckout}
						className={slots.secondaryButton}
					>
						Back to order
					</button>
					<SubmitButton
						label={`Pay ${money(total ?? 0)}`}
						loadingLabel="Processing..."
						className={cn("flex-1", slots.primaryButton)}
					/>
				</div>
			</DynamicFormShell>
		</div>
	);
}
