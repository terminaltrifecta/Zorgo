import * as React from "react";
import { Section, Text } from "@react-email/components";
import type { Order } from "../../universal";
import {
	CateringEmailLayout,
	EmailBadge,
	EmailHighlightRow,
	EmailInvoiceRow,
	EmailProse,
	EmailRow,
	EmailSection,
} from "./components";
import { format } from "date-fns";
import { fmtCents } from "./utils";

export interface CustomerCateringConfirmedProps {
	franchiseName: string;
	primaryColor: string;
	order: Order;
}

export function CustomerCateringConfirmedEmail({
	franchiseName,
	primaryColor,
	order,
}: CustomerCateringConfirmedProps) {
	const {
		customer,
		order_id,
		time_requested,
		delivery_address,
		subtotal,
		service_fee,
		tax,
		total,
		items,
	} = order;

	const guestCount = items
		.filter((i) => i.per_person && i.status !== "removed")
		.reduce((sum, i) => sum + i.quantity, 0);

	const menuItems = items.filter((i) => i.status !== "removed");

	return (
		<CateringEmailLayout
			title={`Your Catering Order is Confirmed — #CAT-${order_id}`}
			preview={`Your catering order #CAT-${order_id} has been confirmed!`}
			subjectPrefix="Catering Order Confirmed"
			senderName={franchiseName}
			headerColor={primaryColor}>
			<Section className="h-2" />

			<EmailBadge label="✓ Confirmed" />

			<EmailProse
				paragraphs={[
					`Hi ${customer.first_name},`,
					"Your catering order has been confirmed! We're excited to be part of your event. Your card on file has been charged for the amount below.",
				]}
			/>

			<EmailSection label="Order Details">
				<EmailRow label="Order #" value={`#CAT-${order_id}`} />
				{time_requested ? (
					<EmailRow
						label="Event Date"
						value={`${format(new Date(time_requested * 1000), "EEEE, MMMM d, yyyy")} at ${format(new Date(time_requested * 1000), "h:mm a")}`}
					/>
				) : null}
				{guestCount > 0 ? (
					<EmailRow label="Guests" value={`${guestCount} guests`} />
				) : null}
				{delivery_address ? (
					<EmailRow label="Delivery To" value={delivery_address} last />
				) : null}
			</EmailSection>

			<EmailSection label="Items">
				{menuItems.map((item, i) => (
					<EmailRow
						key={item.item_id ?? i}
						label={item.name}
						value={`${item.quantity} serving${item.quantity !== 1 ? "s" : ""}`}
						last={i === menuItems.length - 1}
					/>
				))}
			</EmailSection>

			<EmailSection label="Payment">
				{subtotal != null ? (
					<EmailInvoiceRow
						label="Subtotal"
						detail=""
						amount={fmtCents(subtotal)}
					/>
				) : null}
				{service_fee != null ? (
					<EmailInvoiceRow
						label="Service Fee"
						detail=""
						amount={fmtCents(service_fee)}
					/>
				) : null}
				{tax != null ? (
					<EmailInvoiceRow label="Sales Tax" detail="" amount={fmtCents(tax)} />
				) : null}
				{total != null ? (
					<EmailHighlightRow label="Charged" value={fmtCents(total)} />
				) : null}
			</EmailSection>

			<Text className="h-8" />
		</CateringEmailLayout>
	);
}
