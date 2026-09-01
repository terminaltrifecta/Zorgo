import { Hr, Row, Section, Text } from "@react-email/components";
import * as React from "react";
import { addMinutes, isValid } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { Order, RuleSelection } from "../../universal";
import { groupItemPortions } from "../../universal/utils/portionUtils";
import { EmailCta, EmailHighlightRow, EmailInvoiceRow, EmailLayout, EmailProse, EmailSection } from "./components";

const READY_MINUTES = 20;

export const EMAIL_NAME = "Order Confirmation";

export interface OrderConfirmationEmailProps {
	order: Order;
	restaurant: {
		name: string;
		locationName: string;
		address?: string;
	};
	franchiseName: string;
	primaryColor: string;
	subtotal: number;
	tax: number;
	tip?: number;
	discount?: number;
	total: number;
	orderNumber: string;
	/** Absent for a franchise with no zorgo/next site yet — the receipt still sends, just
	 *  without a "View Your Order" link to click. */
	orderUrl?: string;
}

export const OrderConfirmationEmail = ({
	order,
	restaurant,
	franchiseName,
	primaryColor,
	subtotal,
	tax,
	tip,
	total,
	discount,
	orderNumber,
	orderUrl,
}: OrderConfirmationEmailProps) => {
	const customerName = `${order.customer.first_name} ${order.customer.last_name}`;
	const itemDiscountTotal = order.items
		.filter((item) => item.status !== "removed")
		.reduce((sum, item) => sum + (item.discount_amount ?? 0), 0);
	const placed = new Date(order.time_placed);
	const readyTime = isValid(placed)
		? formatInTimeZone(
			addMinutes(placed, READY_MINUTES),
			"America/New_York",
			"hh:mm a",
		)
		: "shortly";

	const previewText = `Order at ${restaurant.name} was successful!`;

	return (
		<EmailLayout
			title={previewText}
			preview={previewText}
			label={EMAIL_NAME}
			franchiseName={franchiseName}
			primaryColor={primaryColor}
			order={order}
		>
			<EmailProse
				paragraphs={[
					`Hello ${customerName.charAt(0).toUpperCase() + customerName.slice(1)}, we've received your order for ${restaurant.name} at ${restaurant.locationName}.`,
					`Order #${orderNumber} — your order will be ready at ${readyTime}!`,
				]}
			/>

			<Section>
				{order.items.map((item, index) => {
					const itemTotal = item.price * item.quantity;
					const selectionsTotal =
						item.selections?.reduce((sum, ruleSelection) => {
							return (
								sum +
								ruleSelection.selections.reduce((selSum, selection) => {
									return selSum + selection.upcharge * selection.quantity;
								}, 0)
							);
						}, 0) || 0;

					const displayName = item.name || `Item ${item.item_id}`;

					return (
						<Section key={index} className="m-2 border-2 border-black">
							<Text className="m-0">
								{item.quantity} x <strong>{displayName}</strong> - $
								{((itemTotal + selectionsTotal) / 100).toFixed(2)}
							</Text>
							{item.comments && (
								<Text className="m-0">
									<em>{item.comments}</em>
								</Text>
							)}
							<Section>
								{groupItemPortions(item).map((group) => (
									<Section key={group.portion ?? "whole"}>
										{/* a section heading only where sections exist —
											items with no scheme read exactly as before */}
										{!!item.portion_scheme && (
											<Text className="m-0 font-bold">
												{group.glyph ? `${group.glyph} ` : ""}
												{group.label}
											</Text>
										)}
										{group.selections.map((ruleSelection: RuleSelection) => (
											<Section
												key={ruleSelection.rule_id}
												className={item.portion_scheme ? "ml-2" : ""}>
												<Text className="m-0 font-semibold">
													{ruleSelection.group_name ||
														`Group ${ruleSelection.rule_id}`}
												</Text>
												{ruleSelection.selections.map(
													(selection, selIndex) => (
														<Row key={selIndex}>
															<Text className="m-0 ml-2">
																{selection.quantity} x {selection.name}
																{selection.upcharge > 0 &&
																	" - $" +
																	(selection.upcharge / 100).toFixed(2)}
															</Text>
														</Row>
													),
												)}
											</Section>
										))}
										{group.additions.length > 0 && (
											<Text
												className={
													item.portion_scheme ? "m-0 ml-2" : "m-0"
												}>
												{group.additions
													.map((c) => c.name)
													.join(", ")}
											</Text>
										)}
										{group.removals.length > 0 && (
											<Text
												className={
													item.portion_scheme ? "m-0 ml-2" : "m-0"
												}>
												<strong>Remove:</strong>{" "}
												{group.removals.map((c) => c.name).join(", ")}
											</Text>
										)}
									</Section>
								))}
							</Section>
							<Hr className="border border-solid border-[#eaeaea] mx-0 w-full" />
						</Section>
					);
				})}
			</Section>

			<EmailSection label="Payment">
				<EmailInvoiceRow label="Subtotal" amount={`$${(subtotal / 100).toFixed(2)}`} />
				{itemDiscountTotal > 0 ? (
					<EmailInvoiceRow label="Item discounts" amount={`-$${(itemDiscountTotal / 100).toFixed(2)}`} accent />
				) : null}
				{discount !== undefined && discount > 0 ? (
					<EmailInvoiceRow label="Promo discount" amount={`-$${(discount / 100).toFixed(2)}`} accent />
				) : null}
				{tip !== undefined && tip > 0 ? (
					<EmailInvoiceRow label="Tip" amount={`$${(tip / 100).toFixed(2)}`} />
				) : null}
				<EmailInvoiceRow label="Tax" amount={`$${(tax / 100).toFixed(2)}`} />
				<EmailHighlightRow label="Total" value={`$${(total / 100).toFixed(2)}`} />
			</EmailSection>

			{orderUrl && <EmailCta label="View Your Order" href={orderUrl} color={primaryColor} />}
		</EmailLayout>
	);
};

export default OrderConfirmationEmail;
