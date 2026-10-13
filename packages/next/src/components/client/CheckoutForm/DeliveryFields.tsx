"use client";

import { useEffect, useState } from "react";
import { LocationField, useField } from "@zorgo/universal/components/Form";
import { useCart, useDelivery } from "@zorgo/universal/hooks/hooks";
import type { Coordinates } from "@zorgo/universal/utils/orderUtils";
import { cn } from "../ItemForm/classes";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

// ORDER_STORE_CONSTANTS.ORDER_TYPE, inlined: the components bundle rewrites
// @zorgo/* imports to "@zorgo/next", and constants aren't on that public surface.
const TAKEOUT = 2;
const DELIVERY = 3;

/**
 * Pickup / delivery toggle plus the delivery address. Renders nothing unless the
 * franchise's delivery config says it delivers, so a pickup-only site mounts it
 * for free. Must be rendered inside a `DynamicFormShell` (the address is a form
 * field, so an empty one blocks submit).
 *
 * The address is pushed into the cart as it's typed — the fee row updates live,
 * and it's already on the working order when the details step starts checkout.
 */
export function DeliveryFields({
	slots = CHECKOUT_FORM_SLOTS,
}: {
	slots?: CheckoutFormSlots;
}) {
	const { available } = useDelivery();
	if (!available) return null;
	return <DeliveryChoice slots={slots} />;
}

function DeliveryChoice({ slots }: { slots: CheckoutFormSlots }) {
	const { orderType, deliveryAddress, setOrderType } = useCart();
	const isDelivery = orderType === DELIVERY;

	return (
		<>
			<h2 className={slots.sectionTitle}>Pickup or delivery</h2>
			<div role="radiogroup" className={slots.formActions}>
				{[
					{ label: "Pickup", value: TAKEOUT },
					{ label: "Delivery", value: DELIVERY },
				].map(({ label, value }) => (
					<button
						key={value}
						type="button"
						role="radio"
						aria-checked={orderType === value}
						onClick={() => setOrderType(value)}
						className={cn(
							"flex-1",
							orderType === value ? slots.primaryButton : slots.secondaryButton,
						)}
					>
						{label}
					</button>
				))}
			</div>
			{isDelivery && <AddressField slots={slots} initialValue={deliveryAddress ?? ""} />}
		</>
	);
}

/** Keyed off `isDelivery` by the parent so registering/unregistering the form field is a mount. */
function AddressField({ slots, initialValue }: { slots: CheckoutFormSlots; initialValue: string }) {
	const { checkAddress, setDeliveryAddress, maxRadiusMiles } = useDelivery();
	const { value } = useField<string>("deliveryAddress");
	// The last Places pick. Coords only apply while the text still matches it —
	// editing after a pick means we no longer know where the address is.
	const [place, setPlace] = useState<{ address: string; coords: Coordinates | null } | null>(null);
	const coords = place && place.address === value ? place.coords : null;

	useEffect(() => {
		// undefined = the field hasn't registered its initial value yet; don't wipe
		// an address persisted from an earlier visit.
		if (value !== undefined) setDeliveryAddress(value, coords);
	}, [value, coords, setDeliveryAddress]);

	// Advisory only — the server re-checks the radius at order creation.
	const range = coords ? checkAddress(coords) : null;

	return (
		<>
			<LocationField
				fieldId="deliveryAddress"
				label="Delivery address"
				placeholder="Start typing your address"
				autoCompleteType="off"
				required
				requiredText="A delivery address is required."
				initialValue={initialValue}
				fieldClassName={slots.fieldInput}
				containerClassName={slots.fieldContainer}
				fieldLabelClassName={slots.fieldLabel}
				fieldErrorClassName={slots.fieldError}
				onCoordsResolved={(c, address) => setPlace({ address, coords: c })}
			/>
			{range?.inRange === false && (
				<p className={slots.submitError}>
					That address is outside our {maxRadiusMiles}-mile delivery radius.
				</p>
			)}
		</>
	);
}
