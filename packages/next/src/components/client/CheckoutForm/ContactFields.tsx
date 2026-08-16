"use client";

import {
	NameFields,
	PhoneField,
	EmailField,
	FieldError,
} from "@zorgo/universal/components/Form";
import { useCustomer } from "@zorgo/universal/hooks/hooks";
import { cn } from "../ItemForm/classes";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/**
 * Name / phone / email inputs, seeded from the stored customer. Must be
 * rendered inside a `DynamicFormShell`.
 */
export function ContactFields({
	slots = CHECKOUT_FORM_SLOTS,
}: {
	slots?: CheckoutFormSlots;
}) {
	const { customer } = useCustomer();

	const fieldStyleProps = {
		fieldClassName: slots.fieldInput,
		containerClassName: slots.fieldContainer,
		fieldLabelClassName: slots.fieldLabel,
		fieldErrorClassName: slots.fieldError,
	};

	return (
		<>
			<NameFields
				firstNameInitialValue={customer.first_name ?? ""}
				lastNameInitialValue={customer.last_name ?? ""}
				fieldClassName={slots.fieldInput}
				fieldLabelClassName={slots.fieldLabel}
				fieldErrorClassName={slots.fieldError}
				childClassName={cn(
					slots.fieldContainer,
					"md:flex-1 md:min-w-0",
				)}
			/>
			<div className="flex flex-col w-full gap-1">
				<PhoneField
					initialValue={customer.phone ?? ""}
					showError={false}
					{...fieldStyleProps}
				/>
				<FieldError name="phone" className={slots.fieldError} />
			</div>
			<div className="flex flex-col w-full gap-1">
				<EmailField
					initialValue={customer.email ?? ""}
					showError={false}
					{...fieldStyleProps}
				/>
				<FieldError name="email" className={slots.fieldError} />
			</div>
		</>
	);
}
