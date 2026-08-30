"use client";

import { useState } from "react";
import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { DynamicFormShell, SubmitButton } from "@zorgo/universal/components/Form";
import { useCustomer, usePayment } from "@zorgo/universal/hooks/hooks";
import { cn, money } from "../ItemForm/classes";
import { CheckoutSteps } from "./CheckoutSteps";
import {
	CHECKOUT_FORM_SLOTS,
	CHECKOUT_HOLD_COPY,
	type CheckoutFormSlots,
	type CheckoutHoldCopy,
} from "./classes";

/**
 * Where Stripe sends the customer back to, and everything we need them to
 * arrive with.
 *
 * Stripe appends `payment_intent`/`setup_intent` + `redirect_status` itself and
 * nothing else, and the redirect is a fresh page load — no store survives it.
 * So anything the success panel needs has to be in this URL: the amount (so a
 * hold can name what will be charged instead of guessing) and the order id +
 * its read token (so we can offer a link to the order).
 */
export function buildReturnUrl({
	siteUrl,
	checkoutHref,
	amountCents,
	orderId,
	orderToken,
}: {
	siteUrl: string;
	checkoutHref: string;
	amountCents: number;
	orderId?: number | null;
	orderToken?: string | null;
}): string {
	const path = checkoutHref.startsWith("/") ? checkoutHref : `/${checkoutHref}`;
	const url = new URL(`${siteUrl}${path}`);
	url.searchParams.set("amount", String(amountCents));
	// Both or neither: an order id with no token points at a page that can only
	// tell the customer their link is incomplete.
	if (orderId && orderToken) {
		url.searchParams.set("order", String(orderId));
		url.searchParams.set("order_token", orderToken);
	}
	return url.toString();
}

/** Step 2: the Stripe payment element. Must be rendered inside `<Elements>`. */
export function PaymentStep({
	slots = CHECKOUT_FORM_SLOTS,
	checkoutHref = "/checkout",
	holdCopy,
}: {
	slots?: CheckoutFormSlots;
	checkoutHref?: string;
	holdCopy?: Partial<CheckoutHoldCopy>;
}) {
	const stripe = useStripe();
	const elements = useElements();
	const {
		total,
		intentType,
		clientSecret,
		orderId,
		submitPayment,
		mintOrderLinkToken,
		paymentElementOptions,
		getReturnUrl,
		resetCheckout,
	} = usePayment();
	const { customer } = useCustomer();
	const [submitError, setSubmitError] = useState<string | undefined>();

	// Catering checks out through a SetupIntent — the state was already in the
	// store and nothing read it, so the button said "Pay $2,400" for a charge
	// that never happened.
	const isHold = intentType === "setup_intent";
	const hold = { ...CHECKOUT_HOLD_COPY, ...holdCopy };

	const handleSubmit = async () => {
		if (!stripe || !elements || !clientSecret) return;

		const { error } = await elements.submit();
		if (error) {
			setSubmitError(error.message ?? "Please check your card details.");
			throw error;
		}

		// Minted here rather than on the way back: after the redirect this order id
		// is gone and the customer's email with it. Best-effort — mintOrderLinkToken
		// swallows its own failures, so checkout proceeds without the link.
		const orderToken =
			orderId && customer.email
				? await mintOrderLinkToken(orderId, customer.email)
				: null;

		const returnUrl = buildReturnUrl({
			// The store's site URL is configured; the origin we are already on is
			// not. Stripe rejects a relative return_url, so fall back rather than
			// interpolate "undefined" into one.
			siteUrl: getReturnUrl() || window.location.origin,
			checkoutHref,
			amountCents: total ?? 0,
			orderId,
			orderToken,
		});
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

				{isHold && (
					<p className={slots.statusMessage}>
						{hold.successMessage(total ? money(total) : null)}
					</p>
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
						label={isHold ? hold.submitLabel : `Pay ${money(total ?? 0)}`}
						loadingLabel={isHold ? hold.submitLoadingLabel : "Processing..."}
						className={cn("flex-1", slots.primaryButton)}
					/>
				</div>
			</DynamicFormShell>
		</div>
	);
}
