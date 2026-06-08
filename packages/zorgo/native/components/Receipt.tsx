import React, { useEffect, useRef, useState } from "react";
import { InteractionManager, Text, View } from "react-native";
import ViewShot from "react-native-view-shot";
import { addMinutes, format, isValid } from "date-fns";

import { ChargeSchema, type ReceiptConfig } from "../../universal/schemas";
import type { OrderConfig } from "../../universal/schemas";
import {
	getOrderMethod,
} from "../../universal/utils/orderUtils";
import {
	aggergateCharges,
	calculateItemPrice,
	TAX_RATE,
} from "../../universal/utils/priceUtils";
import {
	fontFamilyMap,
	formatPhone,
	formatPrice,
	sizeStyles,
} from "../../universal/utils/receiptUtils";
import { Image } from "./Image";

import usePrinterStore from "../store/PrinterStore";
import LogStore from "../../universal/store/LogStore";
import { buildPosSignal } from "../utils/posHealthChecks";
import { Charge } from "@shared";
import type { Order, OrderItem, ReceiptStyle } from "../../universal/interfaces";
import { PrinterStore } from "native/store";

interface ReceiptProps {
	order: Order;
	config: ReceiptStyle;
	logo?: string;
	layoutWidth?: number;
}

export default function Receipt({
	order,
	config,
	logo,
}: ReceiptProps) {



	const { global, header, body, footer } = config;

	const sizes = sizeStyles[global.base_font_size];
	const fontFamily = fontFamilyMap[global.font_family];

	const alignment = global.text_alignment === "center" ? "text-center" : "text-left";

	if (!order) {
		throw new Error("No order selected")
	}


	// ====== from order object ======

	return (

		<View
			collapsable={false}
			style={{ width: 350 }}>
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
								{order.order_code ?? order.order_id}
							</Text>
						)}
						{order.items.some(i => i.status === "removed") && (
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

					{/* Customer Name */}
					{header.show_customer_name && (
						<View >
							<Text className={[sizes.headerText, alignment].join(" ")}>
								{order.customer.first_name} {order.customer.last_name}{" "}
								<Text className="">{getOrderMethod(order.method_id ?? 0)}</Text>
							</Text>
							{!!order.customer.phone && (
								<Text className={[sizes.headerText, alignment].join(" ")}>
									{formatPhone(order.customer.phone)}
								</Text>
							)}
						</View>
					)}

					{/* Times */}
					{header.show_time_info && (
						<View className={[sizes.headerText, alignment].join(" ")}>
							<Text className={[sizes.headerText, alignment].join(" ")}>
								Order Placed {format(order.time_placed, "MM/dd/yyyy h:mm a")}
							</Text>
							<Text className={[sizes.headerText, alignment].join(" ")}>
								Time Requested {format(order.time_placed, "MM/dd/yyyy h:mm a")}
							</Text>
						</View>
					)}
				</View>

				<View className="border-t" />

				{/* Body Section - Items */}
				<View className="flex flex-col gap-3">
					{order.items.map((item, idx) => {
						const removals =
							item.components
								?.filter((comp: any) => comp.quantity_servings === 0)
								.map((comp: any) => comp.name) || [];

						const price = calculateItemPrice(item as any);
						const isRemoved = item.status === "removed";

						return (
							<React.Fragment key={`${item.item_id}-${idx}`}>
								<View className="flex flex-col gap-0.5">
									{/* Item name with quantity */}
									<View
										className={[
											"flex flex-row",
											global.text_alignment === "center"
												? "justify-center gap-4"
												: "justify-between",
										].join(" ")}>
										<View className="min-w-0 flex-1 shrink flex-row gap-2 items-baseline font-bold">
											<Text
												className={[
													sizes.itemQuantity,
													"shrink-0",
													isRemoved
														? "text-gray-400 line-through"
														: "text-black",
												].join(" ")}>
												{item.quantity} x
											</Text>
											<Text
												className={[
													sizes.itemName,
													"shrink",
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

									{/* Selections/Modifiers grouped by rule */}
									{body.show_modifiers &&
										item.selections?.map(
											(ruleSelection: any, rsIdx: number) => {
												const activeSelections = (
													ruleSelection.selections || []
												).filter((s: any) => (s.quantity ?? 0) > 0);
												if (activeSelections.length === 0) return null;

												return (
													<View key={rsIdx} className="ml-6">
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
															activeSelections.map((s: any) => (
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
															))}
													</View>
												);
											},
										)}

									{/* Removals */}
									{body.show_modifiers && removals.length > 0 && (
										<View className="ml-6">
											<Text
												className={[sizes.modifier, "text-gray-600"].join(
													" ",
												)}>
												<Text className="font-medium">Remove:</Text>{" "}
												<Text className="font-bold">
													{removals.join(", ")}
												</Text>
											</Text>
										</View>
									)}

									{/* Item Notes/Comments */}
									{body.show_item_notes && !!item.comments && (
										<View className="ml-6">
											<Text
												className={[
													sizes.notes,
													"text-black font-medium",
												].join(" ")}>
												<Text className="font-medium not-italic">
													Comments:
												</Text>{" "}
												<Text className="font-bold">{item.comments}</Text>
											</Text>
										</View>
									)}
								</View>
								<View className="border-t" />
							</React.Fragment>
						);
					})}
				</View>

				{/* Footer Section - Totals */}
				<View className="flex flex-col gap-1">
					{footer.show_tax && (
						<>
							<View className="flex flex-row justify-between">
								<Text className={[sizes.price, "text-black"].join(" ")}>
									Subtotal
								</Text>
								<Text className={[sizes.price, "text-black"].join(" ")}>
									{formatPrice(order.subtotal ?? 0)}
								</Text>
							</View>
							<View className="flex flex-row justify-between">
								<Text className={[sizes.price, "text-gray-600"].join(" ")}>
									Tax ({TAX_RATE * 100}%)
								</Text>
								<Text className={[sizes.price, "text-gray-600"].join(" ")}>
									{formatPrice(order.tax ?? 0)}
								</Text>
							</View>
							{(order.service_fee ?? 0) > 0 && (
								<View className="flex flex-row justify-between">
									<Text className={[sizes.price, "text-gray-600"].join(" ")}>
										Service fee
									</Text>
									<Text className={[sizes.price, "text-gray-600"].join(" ")}>
										{formatPrice(order.service_fee ?? 0)}
									</Text>
								</View>
							)}
							{(order.discount ?? 0) > 0 && (
								<View className="flex flex-row justify-between">
									<Text className={[sizes.price, "text-gray-600"].join(" ")}>Discount</Text>
									<Text className={[sizes.price, "text-gray-600"].join(" ")}>
										-{formatPrice(order.discount!)}
									</Text>
								</View>
							)}
						</>
					)}

					<View
						className={[
							"flex flex-row",
							global.text_alignment === "center"
								? "justify-center gap-4"
								: "justify-between",
						].join(" ")}>
						<Text className={[sizes.total, "text-black"].join(" ")}>
							Total
						</Text>
						<Text className={[sizes.total, "text-black"].join(" ")}>
							{formatPrice(order.total ?? 0)}
						</Text>
					</View>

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
