"use client";

import { CheckboxField } from "@zorgo/universal/components/Form";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/**
 * Terms + marketing checkboxes. Must be rendered inside a `DynamicFormShell`;
 * the submit handler reads `termsAccepted` / `marketingConsent`.
 */
export function ConsentFields({
	termsLabel = "I have read and agree to the terms of service.",
	marketingLabel = "I consent to receive promotions via text and email.",
	slots = CHECKOUT_FORM_SLOTS,
}: {
	termsLabel?: React.ReactNode;
	marketingLabel?: React.ReactNode;
	slots?: CheckoutFormSlots;
}) {
	return (
		<>
			<CheckboxField
				fieldId="termsAccepted"
				required
				requiredText="You must agree to the terms of service to continue."
				fieldErrorClassName={slots.fieldError}
			>
				{termsLabel}
			</CheckboxField>
			<CheckboxField fieldId="marketingConsent" required={false}>
				{marketingLabel}
			</CheckboxField>
		</>
	);
}
