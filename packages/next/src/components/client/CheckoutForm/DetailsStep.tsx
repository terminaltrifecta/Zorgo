"use client";

import { useState } from "react";
import { DynamicFormShell, SubmitButton } from "@zorgo/universal/components/Form";
import { useCart, useCustomer, usePayment } from "@zorgo/universal/hooks/hooks";
import type { Customer } from "@zorgo/universal/interfaces";
import { cn } from "../ItemForm/classes";
import { CheckoutSteps } from "./CheckoutSteps";
import { ConsentFields } from "./ConsentFields";
import { ContactFields } from "./ContactFields";
import { OrderLines } from "./OrderLine";
import { OrderTotals } from "./OrderTotals";
import { PromoCode } from "./PromoCode";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** Step 1: review the cart, apply a promo, hand over contact details. */
export function DetailsStep({
	slots = CHECKOUT_FORM_SLOTS,
}: {
	slots?: CheckoutFormSlots;
}) {
	const { resetCart } = useCart();
	const { setCustomer } = useCustomer();
	const { startCheckout } = usePayment();
	const [submitError, setSubmitError] = useState<string | undefined>();

	const handleSubmit = async (values: Record<string, unknown>) => {
		const filledCustomer: Customer = {
			first_name: values.firstName as string,
			last_name: values.lastName as string,
			phone: values.phone as string,
			email: values.email as string,
			allow_marketing: values.marketingConsent as boolean,
		};
		setCustomer(filledCustomer);

		try {
			await startCheckout();
		} catch (err) {
			setSubmitError(
				err instanceof Error ? err.message : "Could not start payment.",
			);
		}
	};

	return (
		<div className={slots.stepSection}>
			<CheckoutSteps current={1} slots={slots} />

			<h2 className={slots.sectionTitle}>Your order</h2>
			<OrderLines slots={slots} />

			<OrderTotals slots={slots} />

			<PromoCode slots={slots} />

			<h2 className={slots.sectionTitle}>Contact information</h2>

			<DynamicFormShell onSubmit={handleSubmit} className={slots.form}>
				<ContactFields slots={slots} />
				<ConsentFields slots={slots} />

				{submitError && (
					<p className={slots.submitError}>{submitError}</p>
				)}

				<div className={slots.formActions}>
					<button
						type="button"
						onClick={resetCart}
						className={slots.secondaryButton}
					>
						Clear cart
					</button>
					<SubmitButton
						label="Continue to payment"
						loadingLabel="Setting up..."
						className={cn("flex-1", slots.primaryButton)}
					/>
				</div>
			</DynamicFormShell>
		</div>
	);
}
