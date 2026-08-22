import * as React from "react";
import { EmailHighlightRow, EmailInvoiceRow, EmailLayout, EmailRow, EmailSection } from "@zorgo/backend/emails/components";
import type { FoodTruckQuoteBody } from "../types";
import {
	getAdditionalHourRateCents,
	getAddOnPriceCents,
	getBasePricePerPersonCents,
	getDefaultServiceHours,
	getQuotePricing,
	getSalesTaxPercent,
	getServiceFeePercent,
} from "../quote/pricing";
import { addHoursToTime, fmtCents, fmtDate, fmtTime } from "../utils";

export const EMAIL_NAME = "Food Truck Request";

export interface FoodTruckQuoteEmailProps {
	franchiseName: string;
	primaryColor: string;
	quote: FoodTruckQuoteBody;
}

export function FoodTruckQuoteEmail({ franchiseName, primaryColor, quote: q }: FoodTruckQuoteEmailProps) {
	const selectedAddOns = Array.isArray(q.addOns) ? q.addOns : [];
	const pricing = getQuotePricing(q);
	const serviceHoursDefault = getDefaultServiceHours();
	const totalHours = serviceHoursDefault + pricing.extraHours;
	const endTime = addHoursToTime(q.startTime, totalHours);
	const perPersonBreakdown = selectedAddOns.length > 0
		? `${fmtCents(getBasePricePerPersonCents())} + ${selectedAddOns.map((addOn) => fmtCents(getAddOnPriceCents(addOn))).join(" + ")}`
		: fmtCents(getBasePricePerPersonCents());

	return (
		<EmailLayout
			title={`${q.firstName} ${q.lastName} — Food Truck Quote`}
			preview={`Food truck quote request from ${q.firstName} ${q.lastName}`}
			label={EMAIL_NAME}
			franchiseName={franchiseName}
			primaryColor={primaryColor}
		>
			<EmailSection label="Contact">
				<EmailRow label="Name" value={`${q.firstName} ${q.lastName}`} />
				<EmailRow label="Email" value={q.email} />
				<EmailRow label="Phone" value={q.phone} last />
			</EmailSection>

			<EmailSection label="Event Details">
				<EmailRow label="Event type" value={q.eventType} />
				<EmailRow label="Date" value={fmtDate(q.eventDate)} />
				<EmailRow label="Start time" value={fmtTime(q.startTime)} />
				<EmailRow label="End time" value={fmtTime(endTime)} />
				<EmailRow label="Location" value={q.eventLocation} last />
			</EmailSection>

			<EmailSection label="Menu">
				<EmailRow label="Guests" value={String(pricing.guests)} />
				<EmailInvoiceRow label="Base price" amount={`${fmtCents(getBasePricePerPersonCents())}/person`} />
				{selectedAddOns.length > 0 ? (
					selectedAddOns.map((addOn, i) => (
						<EmailInvoiceRow
							key={addOn}
							label={i === 0 ? "Add-ons" : ""}
							amount={`${addOn} (+${fmtCents(getAddOnPriceCents(addOn))}/person)`}
						/>
					))
				) : (
					<EmailRow label="Add-ons" value="None" />
				)}
				<EmailInvoiceRow label="Per-person total" amount={`${perPersonBreakdown} = ${fmtCents(pricing.perPersonCents)}/person`} />
			</EmailSection>

			<EmailSection label="Estimate">
				<EmailInvoiceRow label="Food" amount={fmtCents(pricing.perPersonCents * pricing.guests)} />
				{pricing.extraHours > 0 ? (
					<EmailInvoiceRow
						label="Additional hours"
						amount={`${pricing.extraHours} × ${fmtCents(getAdditionalHourRateCents())} = ${fmtCents(pricing.extraHoursCents)}`}
					/>
				) : null}
				<EmailInvoiceRow label="Service fee" amount={`${getServiceFeePercent()}% — ${fmtCents(pricing.serviceFeeCents)}`} />
				<EmailInvoiceRow label="Sales tax" amount={`${getSalesTaxPercent()}% — ${fmtCents(pricing.taxCents)}`} />
				<EmailHighlightRow label="Estimated Total" value={fmtCents(pricing.rawTotalCents)} />
			</EmailSection>

			{q.notes ? (
				<EmailSection label="Additional Notes">
					<EmailRow label="Notes" value={q.notes} last />
				</EmailSection>
			) : null}
		</EmailLayout>
	);
}

export default FoodTruckQuoteEmail;
