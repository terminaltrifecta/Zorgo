import {
	Body,
	Container,
	Head,
	Heading,
	Hr,
	Html,
	Img,
	Preview,
	Row,
	Section,
	Tailwind,
	Text,
} from "@react-email/components";
import * as React from "react";
import { addMinutes, isValid } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { Order, RuleSelection } from "../../universal";
import { groupItemPortions } from "../../universal/utils/portionUtils";

const READY_MINUTES = 20;

export interface OrderConfirmationEmailProps {
	order: Order;
	restaurant: {
		name: string;
		locationName: string;
		address?: string;
	};
	subtotal: number;
	tax: number;
	tip?: number;
	discount?: number;
	total: number;
	orderNumber: string;
}

export const OrderConfirmationEmail = ({
	order,
	restaurant,
	subtotal,
	tax,
	tip,
	total,
	discount,
	orderNumber,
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
		<Html>
			<Head />
			<Preview>{previewText}</Preview>
			<Tailwind>
				<Body className="bg-white my-auto mx-auto font-sans px-2 text-center">
					<Container className="border border-solid border-[#eaeaea] rounded my-[40px] mx-auto p-[20px] max-w-[465px]">
						<Section className="mt-[32px]">
							{/* <Img
                src={`${baseUrl}/static/assets/amigoslogo.png`}
                width="100"
                height="80"
                alt="Amigos Street Tacos"
                className="my-0 mx-auto"
              /> */}
						</Section>

						<Heading className="text-black text-[24px] font-normal text-center p-0 my-[30px] mx-0">
							We have received your order for <strong>{restaurant.name}</strong>{" "}
							at <strong>{restaurant.locationName}</strong>
						</Heading>

						<Text className="text-black text-[14px] leading-[24px]">
							Hello,{" "}
							{customerName.charAt(0).toUpperCase() + customerName.slice(1)},
							Order #{orderNumber}
						</Text>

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
										<Hr className="border border-solid border-[#eaeaea]  mx-0 w-full" />
									</Section>
								);
							})}
						</Section>

						<Section className="">
							<Text className="text-lg m-0">
								Subtotal: ${(subtotal / 100).toFixed(2)}
							</Text>
							{itemDiscountTotal > 0 && (
								<Text className="text-lg m-0">
									Item discounts: -${(itemDiscountTotal / 100).toFixed(2)}
								</Text>
							)}
							{discount !== undefined && discount > 0 && (
								<Text className="text-lg m-0">
									Promo discount: -${(discount / 100).toFixed(2)}
								</Text>
							)}
							{tip !== undefined && tip > 0 && (
								<Text className="text-lg m-0">
									Tip: ${(tip / 100).toFixed(2)}
								</Text>
							)}
							<Text className="text-lg m-0">
								Tax: ${(tax / 100).toFixed(2)}
							</Text>
							<Text className="text-lg m-0">
								<strong>Total:</strong> ${(total / 100).toFixed(2)}
							</Text>
						</Section>

						<Hr className="border border-solid border-[#eaeaea] my-[26px] mx-0 w-full" />

						<Section className="text-center">
							<table className="w-full">
								<tr className="w-full">
									<td align="center">
										{/* <Img
                      alt="Amigos Street Tacos Logo"
                      height="42"
                      src={`${baseUrl}/static/assets/amigoslogo.png`}
                    /> */}
									</td>
								</tr>
								<tr>
									<td align="center">
										<Text className="m-0 font-bold">
											Online ordering system locally developed by Zorgo.
										</Text>
										<Text className="m-0 text-gray-500">
											Continue ordering online to support local businesses!
										</Text>
										<Text className="m-0 font-bold">
											Your order will be ready at {readyTime}!
										</Text>
									</td>
								</tr>
							</table>
						</Section>
					</Container>
				</Body>
			</Tailwind>
		</Html>
	);
};

export default OrderConfirmationEmail;
