"use client";

import { useMemo, useState } from "react";
import { DateTime, DynamicFormShell, SubmitButton } from "@zorgo/universal/components/Form";
import { useCart, useCustomer, useLocation, usePayment } from "@zorgo/universal/hooks/hooks";
import type { Customer, Location } from "@zorgo/universal/interfaces";
import {
	earliestOrderingSlot,
	orderingInstant,
} from "@zorgo/universal/utils/locationOrderingAvailability";
import { getLocationHoursForDate } from "@zorgo/universal/utils/locationUtils";
import { cn } from "../ItemForm/classes";
import { CheckoutSteps } from "./CheckoutSteps";
import { ConsentFields } from "./ConsentFields";
import { ContactFields } from "./ContactFields";
import { DeliveryFields } from "./DeliveryFields";
import { OrderLines } from "./OrderLine";
import { OrderTotals } from "./OrderTotals";
import { PromoCode } from "./PromoCode";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** A location's open/close on one date, as "HH:MM" — a close at or before the
 * open reads as closing after midnight (mirrors the same fix in zestia's
 * catering form's hoursOn, for the same overnight-window locations). */
function pickupTimeBounds(location: Location | null, dateStr: string | undefined) {
	if (!location || !dateStr) return {};
	const { open, close } = getLocationHoursForDate(location, dateStr);
	if (!open) return {};
	return { min: open, max: close && close <= open ? "23:59" : (close ?? undefined) };
}

/** Step 1: review the cart, apply a promo, hand over contact details. */
export function DetailsStep({
	slots = CHECKOUT_FORM_SLOTS,
	minimumNoticeMinutes,
}: {
	slots?: CheckoutFormSlots;
	/** See `CheckoutForm`'s prop of the same name — null/undefined skips the pickup-time field. */
	minimumNoticeMinutes?: number | null;
}) {
	const { resetCart, setTimeRequested } = useCart();
	const { setCustomer } = useCustomer();
	const { currentLocation } = useLocation();
	const { startCheckout } = usePayment();
	const [submitError, setSubmitError] = useState<string | undefined>();

	const schedulesPickup = minimumNoticeMinutes != null;
	const noticeHours = minimumNoticeMinutes != null ? minimumNoticeMinutes / 60 : undefined;
	const defaultSlot = useMemo(
		() => (minimumNoticeMinutes != null ? earliestOrderingSlot(minimumNoticeMinutes) : null),
		[minimumNoticeMinutes],
	);

	const handleSubmit = async (values: Record<string, unknown>) => {
		const filledCustomer: Customer = {
			first_name: values.firstName as string,
			last_name: values.lastName as string,
			phone: values.phone as string,
			email: values.email as string,
			allow_marketing: values.marketingConsent as boolean,
		};
		setCustomer(filledCustomer);

		if (schedulesPickup) {
			setTimeRequested(
				orderingInstant(values.date as string, values.time as string).toISOString(),
			);
		}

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

			<DynamicFormShell onSubmit={handleSubmit} className={slots.form}>
				<DeliveryFields slots={slots} />

				{schedulesPickup && (
					<>
						<h2 className={slots.sectionTitle}>Pickup time</h2>
						<DateTime
							dateLabel="Pickup date"
							timeLabel="Pickup time"
							minimumNoticeHours={noticeHours}
							minDate={new Date()}
							dateInitialValue={defaultSlot?.date}
							timeInitialValue={defaultSlot?.time}
							timeBounds={(values) =>
								pickupTimeBounds(currentLocation, values.date as string | undefined)
							}
						/>
					</>
				)}

				<h2 className={slots.sectionTitle}>Contact information</h2>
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
