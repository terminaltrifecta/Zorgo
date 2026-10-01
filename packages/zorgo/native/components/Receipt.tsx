import React, { useEffect, useRef, useState } from "react";
import { InteractionManager, Text, View } from "react-native";
import ViewShot from "react-native-view-shot";
import { format, isValid } from "date-fns";

import { ChargeSchema, type ReceiptConfig } from "../../universal/schemas";
import type { OrderConfig } from "../../universal/schemas";
import {
	formatDueTime,
	getOrderDueTime,
	getOrderMethod,
	getTableDisplay,
	orderRef,
} from "../../universal/utils/orderUtils";
import useTableStore from "../../universal/store/TableStore";
import { MenuStore } from "../../universal/store";
import {
	aggergateCharges,
	calculateItemPrice,
	getSuccessfulCharges,
} from "../../universal/utils/priceUtils";
import {
	fontFamilyMap,
	formatPhone,
	formatPrice,
	sizeStyles,
} from "../../universal/utils/receiptUtils";
import { groupItemPortions } from "../../universal/utils/portionUtils";
import { Image } from "./Image";
import { PortionGlyph } from "./PortionGlyph";

import usePrinterStore from "../store/PrinterStore";
import type {
	Order,
	OrderItem,
	Charge as ChargeInterface,
} from "../../universal/interfaces";

interface ReceiptProps {
	order: Order;
	config: ReceiptConfig;
	logo?: string;
	layoutWidth?: number;
}

export default function Receipt({ order, config, logo }: ReceiptProps) {
	if (!order) {
		throw new Error("No order selected");
	}

	const tables = useTableStore((s) => s.tables);
	const tableDisplay = getTableDisplay(order.table_number, tables);

	const { global, header, body, footer } = config;

	const sizes = sizeStyles[global.base_font_size];
	const fontFamily = fontFamilyMap[global.font_family];
	const alignment =
		global.text_alignment === "center" ? "text-center" : "text-left";

	const deliveryMinutes = MenuStore(
		(s) => s.franchiseDeliveryConfig.delivery_minutes,
	);
	const dueAt = getOrderDueTime(order, deliveryMinutes);

	const receiptItems = order.items;

	// Successful charges only — must match POS OrderSummary (pending rows inflate totals).
	const settledCharges = getSuccessfulCharges(
		order.charges as ChargeInterface[],
	);
	const subtotal = order.subtotal ?? 0;
	const charge =
		settledCharges.length > 0
			? aggergateCharges(settledCharges)
			: ChargeSchema.parse({
					id: -1,
					total: subtotal + Math.floor(subtotal * 0.06),
					subtotal,
					tax: Math.floor(subtotal * 0.06),
					charge_status: 1,
				});

	const amountBeforeGratuity =
		charge.subtotal +
		charge.tax +
		(charge.service_fee ?? 0) +
		(charge.delivery_fee ?? 0) -
		(charge.discount ?? 0);

	const serviceFeeCents = charge.service_fee ?? 0;
	const deliveryFeeCents = charge.delivery_fee ?? 0;
	// Always itemised when charged — it's money the customer paid, not a display preference.
	const showDeliveryFeeRow = footer.show_tax_breakdown && deliveryFeeCents > 0;
	const showServiceFeeRow =
		footer.show_tax_breakdown &&
		footer.show_service_fee &&
		serviceFeeCents > 0;
	const mergeTaxAndServiceFeeIntoTaxRow =
		footer.show_tax_breakdown &&
		footer.show_tax &&
		!footer.show_service_fee &&
		serviceFeeCents > 0;
	const taxRowLabel = mergeTaxAndServiceFeeIntoTaxRow
		? "Tax and service fee"
		: "Tax";
	const taxRowCents = mergeTaxAndServiceFeeIntoTaxRow
		? charge.tax + serviceFeeCents
		: charge.tax;

	return (
		<View collapsable={false} style={{ width: 350 }}>
			<View
				collapsable={false}
				className={[
					"bg-white flex flex-col",
					fontFamily,
					sizes.container,
				].join(" ")}>
				{/* Header Section */}
				<View className="flex flex-col gap-1">
					{/* Order Number & Logo Row */}
					<View
						className={[
							"flex flex-row items-start justify-between",
							global.text_alignment === "center" && "justify-center",
						].join(" ")}>
						{header.show_order_number && (
							<Text
								className={[
									sizes.orderNumber,
									header.order_number_style === "bold"
										? "font-black"
										: "font-normal",
									"text-black",
								].join(" ")}>
								{orderRef(order)}
							</Text>
						)}
						{order.items.some((i) => i.status === "removed") && (
							<Text
								className={[sizes.headerText, "text-red-700 font-black"].join(
									" ",
								)}>
								MODIFIED
							</Text>
						)}

						{header.show_logo &&
							!!logo &&
							global.text_alignment !== "center" && (
								<Image
									source={{ uri: logo }}
									className="w-12 h-12"
									resizeMode="contain"
								/>
							)}
					</View>

					{/* Customer Name + order method */}
					{header.show_customer_name && (
						<View>
							<Text
								className={[
									sizes.headerText,
									alignment,
									"text-black font-medium",
								].join(" ")}>
								{order.customer.first_name} {order.customer.last_name}{" "}
								<Text className="text-gray-500">
									- {getOrderMethod(order.method_id ?? 0)}
								</Text>
							</Text>
							{!!order.customer.phone && (
								<Text
									className={[sizes.headerText, alignment, "text-gray-600"].join(
										" ",
									)}>
									{formatPhone(order.customer.phone)}
								</Text>
							)}
							{tableDisplay && (
								<Text
									numberOfLines={1}
									className={[sizes.headerText, alignment, "text-gray-600"].join(" ")}>
									Table {tableDisplay}
								</Text>
							)}
						</View>
					)}

					{/* Delivery address — ungated: the driver needs it regardless of receipt config. */}
					{!!order.delivery_address && (
						<View>
							<Text
								className={[
									sizes.headerText,
									alignment,
									"text-black font-bold",
								].join(" ")}>
								Deliver to
							</Text>
							<Text
								className={[sizes.headerText, alignment, "text-black"].join(" ")}>
								{order.delivery_address}
							</Text>
						</View>
					)}

					{/* Times */}
					{header.show_time_info && (
						<View>
							<Text
								className={[sizes.headerText, alignment, "text-gray-600"].join(
									" ",
								)}>
								Placed {format(order.time_placed, "MM/dd/yyyy h:mm a")}
							</Text>
							<Text
								className={[sizes.headerText, alignment, "text-gray-600"].join(
									" ",
								)}>
								Due {formatDueTime(dueAt, new Date(order.time_placed))}
							</Text>
						</View>
					)}
				</View>

				<View className="border-t border-gray-300" />

				{/* Body Section - Items */}
				<View className="flex flex-col gap-3">
					{receiptItems.map((item, idx) => {
						const portionGroups = groupItemPortions(item);
						// portioned items nest their rules under a section heading
						const modifierIndent = item.portion_scheme ? "ml-10" : "ml-6";
						const price = calculateItemPrice(item as any);
						const isRemoved = item.status === "removed";

						return (
							<React.Fragment key={`${item.item_id}-${idx}`}>
								<View className="flex flex-col gap-0.5">
									{isRemoved && (
										<Text
											className={[
												sizes.footer,
												"font-semibold uppercase text-gray-500",
											].join(" ")}>
											Removed
										</Text>
									)}

									{/* Item name with quantity */}
									<View
										className={[
											"flex flex-row",
											global.text_alignment === "center"
												? "justify-center gap-4"
												: "justify-between",
										].join(" ")}>
										<View className="flex-1 shrink flex-row gap-2 items-baseline">
											<Text
												className={[
													sizes.itemQuantity,
													"shrink-0 font-bold",
													isRemoved
														? "text-gray-400 line-through"
														: "text-black",
												].join(" ")}>
												{item.quantity} x
											</Text>
											<Text
												className={[
													sizes.itemName,
													"shrink font-bold",
													isRemoved
														? "text-gray-400 line-through"
														: "text-black",
												].join(" ")}>
												{item.name}
											</Text>
										</View>
										{body.show_prices && (
											<Text
												className={[
													sizes.price,
													"shrink-0",
													isRemoved
														? "text-gray-400 line-through"
														: "text-black",
												].join(" ")}>
												{formatPrice(price)}
											</Text>
										)}
									</View>

									{/* Translated name(s), e.g. Arabic for Al Masgoof (PROJ-13) */}
									{item.name_translations &&
										Object.values(item.name_translations).map((translated) => (
											<Text
												key={translated}
												style={{ writingDirection: "rtl" }}
												className={[sizes.itemName, "font-bold text-black"].join(" ")}>
												{translated}
											</Text>
										))}

									{/* Selections/Modifiers grouped by rule */}
									{body.show_modifiers &&
										portionGroups.map((group) => (
											<React.Fragment
												key={group.portion ?? "whole"}>
												{/* A section heading only where sections exist —
													items with no scheme print exactly as before */}
												{!!item.portion_scheme && (
													<View className="ml-6 flex-row items-center gap-1">
														<PortionGlyph
															portion={group.portion}
															scheme={item.portion_scheme}
															color="#4b5563"
														/>
														<Text
															className={[
																sizes.modifier,
																"font-semibold text-gray-700",
															].join(" ")}>
															{group.label}
														</Text>
													</View>
												)}

												{group.selections.map(
													(ruleSelection: any, rsIdx: number) => {
														const activeSelections = (
															ruleSelection.selections || []
														).filter((s: any) => (s.quantity ?? 0) > 0);
														if (activeSelections.length === 0)
															return null;

														return (
															<View
																key={rsIdx}
																className={modifierIndent}>
																<Text
																	className={[
																		sizes.modifier,
																		"text-gray-600",
																	].join(" ")}>
																	<Text className="font-medium">
																		{ruleSelection.group_name}:
																	</Text>{" "}
																	{body.compact_view
																		? activeSelections
																				.map((s: any) =>
																					s.quantity > 1
																						? `${s.quantity}x ${s.name}`
																						: s.name,
																				)
																				.join(", ")
																		: ""}
																</Text>

																{!body.compact_view &&
																	activeSelections.map(
																		(s: any) => (
																			<Text
																				key={s.id}
																				className={[
																					sizes.modifier,
																					"text-gray-600 ml-2",
																				].join(" ")}>
																				{s.quantity > 1
																					? `• ${s.quantity}x ${s.name}`
																					: `• ${s.name}`}
																			</Text>
																		),
																	)}
															</View>
														);
													},
												)}

												{group.additions.length > 0 && (
													<View className={modifierIndent}>
														<Text
															className={[
																sizes.modifier,
																"text-gray-600",
															].join(" ")}>
															{group.additions
																.map((c) => c.name)
																.join(", ")}
														</Text>
													</View>
												)}

												{/* Removals */}
												{group.removals.length > 0 && (
													<View className={modifierIndent}>
														<Text
															className={[
																sizes.modifier,
																"text-gray-600",
															].join(" ")}>
															<Text className="font-medium">
																Remove:
															</Text>{" "}
															{group.removals
																.map((c) => c.name)
																.join(", ")}
														</Text>
													</View>
												)}
											</React.Fragment>
										))}

									{/* Item Notes/Comments */}
									{body.show_item_notes && !!item.comments && (
										<View className="ml-6">
											<Text
												className={[sizes.notes, "text-gray-500"].join(" ")}>
												<Text className="font-medium not-italic">
													Comments:
												</Text>{" "}
												{item.comments}
											</Text>
										</View>
									)}
								</View>
								<View className="border-t border-gray-300" />
							</React.Fragment>
						);
					})}
				</View>

				{/* Footer Section - Totals */}
				<View className="flex flex-col gap-1">
					{footer.show_tax_breakdown && footer.show_subtotal && (
						<View className="flex flex-row justify-between">
							<Text className={[sizes.price, "text-black"].join(" ")}>
								Subtotal
							</Text>
							<Text className={[sizes.price, "text-black"].join(" ")}>
								{formatPrice(charge.subtotal)}
							</Text>
						</View>
					)}

					{footer.show_tax_breakdown && footer.show_tax && (
						<View className="flex flex-row justify-between">
							<Text className={[sizes.price, "text-gray-600"].join(" ")}>
								{taxRowLabel}
							</Text>
							<Text className={[sizes.price, "text-gray-600"].join(" ")}>
								{formatPrice(taxRowCents)}
							</Text>
						</View>
					)}

					{showServiceFeeRow && (
						<View className="flex flex-row justify-between">
							<Text className={[sizes.price, "text-gray-600"].join(" ")}>
								Service fee
							</Text>
							<Text className={[sizes.price, "text-gray-600"].join(" ")}>
								{formatPrice(serviceFeeCents)}
							</Text>
						</View>
					)}

					{showDeliveryFeeRow && (
						<View className="flex flex-row justify-between">
							<Text className={[sizes.price, "text-gray-600"].join(" ")}>
								Delivery fee
							</Text>
							<Text className={[sizes.price, "text-gray-600"].join(" ")}>
								{formatPrice(deliveryFeeCents)}
							</Text>
						</View>
					)}

					{footer.show_tax_breakdown &&
						footer.show_tip &&
						!footer.show_suggested_tips &&
						!footer.show_customer_signature &&
						(charge.tip ?? 0) > 0 && (
							<View className="flex flex-row justify-between">
								<Text className={[sizes.price, "text-gray-600"].join(" ")}>
									Tip
								</Text>
								<Text className={[sizes.price, "text-gray-600"].join(" ")}>
									{formatPrice(charge.tip ?? 0)}
								</Text>
							</View>
						)}

					{footer.show_suggested_tips &&
						!footer.show_customer_signature &&
						(footer.suggested_tip_percentages?.length ?? 0) > 0 && (
							<View className="my-1 flex flex-col gap-1 rounded-lg border border-gray-400 p-2">
								{footer.suggested_tip_percentages!.map((pct, i) => (
									<View
										key={`sug-${i}-${pct}`}
										className="flex flex-row justify-between">
										<Text className={[sizes.price, "text-gray-600"].join(" ")}>
											Suggested tip ({Math.round(pct * 100)}%)
										</Text>
										<Text className={[sizes.price, "text-gray-600"].join(" ")}>
											{formatPrice(Math.round(charge.subtotal * pct))}
										</Text>
									</View>
								))}
							</View>
						)}

					{footer.show_grand_total && !footer.show_customer_signature && (
						<View
							className={[
								"flex flex-row items-baseline gap-2",
								global.text_alignment === "center"
									? "justify-center"
									: "justify-end",
							].join(" ")}>
							<Text className={[sizes.total, "text-black"].join(" ")}>
								{footer.total_line_label}
							</Text>
							<Text className={[sizes.total, "text-black"].join(" ")}>
								{formatPrice(charge.total)}
							</Text>
						</View>
					)}

					{/* Customer / cardholder signature copy */}
					{footer.show_customer_signature && (
						<View className="mt-2 flex flex-col gap-2 border border-gray-800 p-2">
							<Text className={[sizes.price, "font-black text-black"].join(" ")}>
								Tip & total (customer)
							</Text>

							{footer.show_suggested_tips &&
								(footer.suggested_tip_percentages?.length ?? 0) > 0 && (
									<View className="flex flex-col gap-1.5">
										{footer.suggested_tip_percentages!.map((pct, i) => {
											const tipAmt = Math.round(charge.subtotal * pct);
											const totalWithTip = amountBeforeGratuity + tipAmt;
											return (
												<View
													key={`sig-sug-${i}-${pct}`}
													className="flex flex-row items-start gap-2">
													<Text
														className={[sizes.price, "text-black"].join(" ")}>
														☐
													</Text>
													<View className="flex-1 shrink flex flex-col gap-0.5">
														<View className="flex flex-row flex-wrap justify-between gap-x-2">
															<Text
																className={[
																	sizes.price,
																	"shrink text-black",
																].join(" ")}>
																{`${Math.round(pct * 100)}% tip (${formatPrice(
																	tipAmt,
																)})`}
															</Text>
															<Text
																className={[
																	sizes.price,
																	"font-semibold text-black",
																].join(" ")}>
																Total {formatPrice(totalWithTip)}
															</Text>
														</View>
													</View>
												</View>
											);
										})}
									</View>
								)}

							<View className="mt-1 flex flex-col gap-2">
								<View className="flex flex-row items-end gap-2">
									<Text
										className={[sizes.price, "shrink-0 text-black"].join(" ")}>
										Custom tip: $
									</Text>
									<View className="min-h-[14px] flex-1 shrink border-b border-black" />
								</View>
								<View className="flex flex-row items-end gap-2">
									<Text
										className={[sizes.price, "shrink-0 text-black"].join(" ")}>
										Grand total (write amount): $
									</Text>
									<View className="min-h-[14px] flex-1 shrink border-b border-black" />
								</View>
							</View>

							<View className="mt-2 flex flex-col gap-2 border-t border-gray-400 pt-2">
								<Text className={[sizes.footer, "text-black"].join(" ")}>
									{footer.customer_signature_agreement}
								</Text>
								<View className="flex flex-row items-end gap-2">
									<Text
										className={[sizes.price, "shrink-0 text-black"].join(" ")}>
										Signature:
									</Text>
									<View className="min-h-[18px] flex-1 shrink border-b border-black" />
								</View>
							</View>
						</View>
					)}

					{/* Custom Message */}
					{!!footer.custom_message && (
						<Text
							className={["mt-2 text-gray-600", sizes.footer, alignment].join(
								" ",
							)}>
							{footer.custom_message}
						</Text>
					)}
				</View>
			</View>
		</View>
	);
}
