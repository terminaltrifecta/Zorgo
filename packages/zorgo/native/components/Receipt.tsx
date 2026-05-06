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
import type { OrderItem } from "../../universal/interfaces";

interface ReceiptProps {
	order?: OrderConfig | null;
	config: ReceiptConfig;
	logo?: string;
}

export default function Receipt({
	order,
	config,
	logo,
}: ReceiptProps) {
	const receiptRef = useRef<ViewShot>(null!);


	// what to do once there is a receipt ref
	useEffect(() => {
		usePrinterStore.setState({ receiptRef });
		return () => {
			usePrinterStore.setState({ receiptRef: null });
		};
	}, [receiptRef]);


	// what to do on layout
	function handleLayout() {
		return null;
	}



	// ====== things we'll get from the receipt config ======

	// based off printer width
	const receiptWidth = 300

	// based off printer config
	const receiptVerticalScale = 1.25

	// ====== from style config ======

	const { global, header, body, footer } = config;

	const sizes = sizeStyles[global.base_font_size];
	const fontFamily = fontFamilyMap[global.font_family];

	const alignment = global.text_alignment === "center" ? "text-center" : "text-left";

	if (!order) {
		throw new Error("No order selected")
	}

	// ====== from order object ======

	const source = getOrderMethod(order.method_id as number) || `Method ${order.method_id ?? "-"}`;

	// should be from order object
	const dueAt = (() => {
		if (!order.time_requested) return addMinutes(order.time_placed, 20);
		const parsed = new Date(order.time_requested as any);
		return isValid(parsed) ? parsed : addMinutes(order.time_placed, 20);
	})();
	const receiptItems = order.items;

	// Calculate totals from charges
	const hasCharges = Array.isArray(order.charges) && order.charges.length > 0;
	const fallbackSubtotal =
		order.subtotal ??
		order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);

	const charge = hasCharges
		? aggergateCharges(order.charges as Charge[])
		: {
			id: -1,
			subtotal: fallbackSubtotal,
			tax: Math.floor(fallbackSubtotal * 0.06),
			total: fallbackSubtotal + Math.floor(fallbackSubtotal * 0.06),
			tip: 0,
			discount: 0,
			service_fee: 0,
			charge_status: 1,
		};
	return (
		<ViewShot
			ref={receiptRef}
			style={{ backgroundColor: "white", alignSelf: "flex-start" }}
			options={{
				format: "jpg",
				quality: 0.9,
				handleGLSurfaceViewOnAndroid: true,
			}}>
			<View
				collapsable={false}
				style={{
					width: receiptWidth, // in pixels
					transform: [{ scaleY: receiptVerticalScale }]
				}}>
				<View
					collapsable={false}
					onLayout={() => handleLayout()}
					style={{
						width: receiptWidth,
						transform: [
							{ scaleY: receiptVerticalScale },
						],
					}}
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
									{order.order_id}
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
							<View className={[sizes.headerText, alignment].join(" ")}>
								<Text className="font-medium text-black">
									{order.customer.first_name} {order.customer.last_name}{" "}
									<Text className="text-gray-500">- {source}</Text>
								</Text>
								{!!order.customer.phone && (
									<Text className="text-gray-600">
										{formatPhone(order.customer.phone)}
									</Text>
								)}
							</View>
						)}

						{/* Times */}
						{header.show_time_info && (
							<View className={[sizes.headerText, alignment].join(" ")}>
								<Text className="text-gray-600">
									Placed {format(order.time_placed, "MM/dd/yyyy h:mm a")}
								</Text>
								<Text className="text-gray-600">
									Due {format(dueAt, "h:mm a")}
								</Text>
							</View>
						)}
					</View>

					<View className="border-t" />

					{/* Body Section - Items */}
					<View className="flex flex-col gap-3">
						{receiptItems.map((item, idx) => {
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
											<View className="flex flex-row gap-2 items-baseline font-bold">
												<Text
													className={[
														sizes.itemQuantity,
														isRemoved
															? "text-gray-400 line-through"
															: "text-black",
													].join(" ")}>
													{item.quantity} x
												</Text>
												<Text
													className={[
														sizes.itemName,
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
						{footer.show_tax_breakdown && (
							<>
								<View
									className={[
										"flex flex-row justify-between",
										sizes.price,
									].join(" ")}>
									<Text>Subtotal</Text>
									<Text>{formatPrice(charge.subtotal)}</Text>
								</View>
								<View
									className={[
										"flex flex-row justify-between",
										sizes.price,
										"text-gray-600",
									].join(" ")}>
									<Text>Tax</Text>
									<Text>{formatPrice(charge.tax)}</Text>
								</View>
								{!!charge.tip && charge.tip > 0 && (
									<View
										className={[
											"flex flex-row justify-between",
											sizes.price,
											"text-gray-600",
										].join(" ")}>
										<Text>Tip</Text>
										<Text>{formatPrice(charge.tip)}</Text>
									</View>
								)}
							</>
						)}

						<View
							className={[
								"flex flex-row",
								sizes.total,
								global.text_alignment === "center"
									? "justify-center"
									: "justify-end",
							].join(" ")}>
							<Text>{formatPrice(charge.total)}</Text>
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
		</ViewShot>
	);
}
