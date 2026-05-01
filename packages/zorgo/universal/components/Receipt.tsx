import React from "react";
import { twMerge } from "tailwind-merge";
import {
	ReceiptConfig,
	OrderConfig,
	OrderItemSchema,
	ChargeSchema,
} from "../schemas";
import { z } from "zod";
import { addMinutes, format } from "date-fns";
import type {
	Charge as ChargeInterface,
	OrderItem as OrderItemInterface,
} from "../interfaces";
import { aggergateCharges, calculateItemPrice } from "../utils/priceUtils";
import { getOrderMethod } from "../utils/orderUtils";
import { getCurrentVersionItems, getOrderVersionCode } from "../utils/orderUtils";
import {
	fontFamilyMap,
	formatPhone,
	formatPrice,
	sizeStyles,
} from "../utils/receiptUtils";

type OrderItem = z.infer<typeof OrderItemSchema>;

interface ReceiptProps {
	order: OrderConfig;
	config: ReceiptConfig;
	logo?: string;
}

export default function Receipt({ order, config, logo }: ReceiptProps) {
	const { global, header, body, footer } = config;
	const sizes = sizeStyles[global.base_font_size];
	const fontFamily = fontFamilyMap[global.font_family];
	const alignment =
		global.text_alignment === "center" ? "text-center" : "text-left";

	const dueAt = order.time_requested // time that its due
		? new Date(order.time_requested)
		: addMinutes(order.time_placed, 20);
	const versionCode = getOrderVersionCode(order as any);
	const receiptItems =
		versionCode > 1
			? getCurrentVersionItems(order as any, { includeRemoved: true })
			: order.items;

	// Calculate totals from charges
	// TODO: Before we move into different states, pull the tax from a shared source
	const hasCharges = Array.isArray(order.charges) && order.charges.length > 0;
	const subtotal = order.subtotal ?? 0;
	const charge = hasCharges
		? aggergateCharges(order.charges as ChargeInterface[])
		: ChargeSchema.parse({
				id: -1,
				total: subtotal + Math.floor(subtotal * 0.06),
				subtotal,
				tax: Math.floor(subtotal * 0.06),
				charge_status: 1,
			});

	return (
		<div
			className={twMerge(
				"bg-gray-100 rounded-2xl flex flex-col w-full max-h-[80vh] overflow-y-auto",
				fontFamily,
				sizes.container,
				alignment,
			)}>
			{/* Header Section */}
			<div className="flex flex-col gap-1">
				{/* Order Number & Logo Row */}
				<div
					className={twMerge(
						"flex items-start justify-between",
						global.text_alignment === "center" && "justify-center",
					)}>
					{header.show_order_number && (
						<span
							className={twMerge(
								sizes.orderNumber,
								header.order_number_style === "bold"
									? "font-black"
									: "font-normal",
							)}>
							{order.order_id}
						</span>
					)}
					{versionCode > 1 && (
						<span className={twMerge(sizes.headerText, "font-black text-red-700")}>
							MODIFIED v{versionCode}
						</span>
					)}
					{header.show_logo && logo && global.text_alignment !== "center" && (
						<img src={logo} alt="Logo" className="w-12 h-12 object-contain" />
					)}
				</div>

				{/* Customer Name */}
				{header.show_customer_name && (
					<div className={sizes.headerText}>
						<div className="font-medium">
							{order.customer.first_name} {order.customer.last_name}{" "}
							<span className="text-gray-500">
								- {getOrderMethod(order.method_id ?? 0)}
							</span>
						</div>
						{!!order.customer.phone && (
							<div className="text-gray-600">
								{formatPhone(order.customer.phone)}
							</div>
						)}
					</div>
				)}

				{/* Customer Name */}
				{header.show_time_info && (
					<div className={sizes.headerText}>
						<div className="text-gray-600">
							Placed {format(order.time_placed, "MM/dd/yyyy h:mm a")}
						</div>
						<div className="text-gray-600">Due {format(dueAt, "h:mm a")}</div>
					</div>
				)}
			</div>

			{/* Divider */}
			<div className="border-t border-gray-300" />

			{/* Body Section - Items */}
			<div className="flex flex-col gap-3">
				{receiptItems.map((item, idx) => (
					<>
						<ReceiptItem
							key={idx}
							item={item}
							sizes={sizes}
							showModifiers={body.show_modifiers}
							showNotes={body.show_item_notes}
							showPrices={body.show_prices}
							compactView={body.compact_view}
							alignment={global.text_alignment}
						/>
						<div className="border-t border-gray-300" />
					</>
				))}
			</div>

			{/* Footer Section - Totals */}
			<div className="flex flex-col gap-1">
				{footer.show_tax_breakdown && (
					<>
						<div className={twMerge("flex justify-between", sizes.price)}>
							<span>Subtotal</span>
							<span>{formatPrice(charge.subtotal)}</span>
						</div>
						<div
							className={twMerge(
								"flex justify-between",
								sizes.price,
								"text-gray-600",
							)}>
							<span>Tax</span>
							<span>{formatPrice(charge.tax)}</span>
						</div>

						{charge.tip && charge.tip > 0 && (
							<div
								className={twMerge(
									"flex justify-between",
									sizes.price,
									"text-gray-600",
								)}>
								<span>Tip</span>
								<span>{formatPrice(charge.tip)}</span>
							</div>
						)}
					</>
				)}
				<div
					className={twMerge(
						"flex",
						sizes.total,
						global.text_alignment === "center"
							? "justify-center"
							: "justify-end",
					)}>
					{formatPrice(charge.total)}
				</div>

				{/* Custom Message */}
				{footer.custom_message && (
					<div
						className={twMerge("mt-2 text-gray-600", sizes.footer, alignment)}>
						{footer.custom_message}
					</div>
				)}
			</div>
		</div>
	);
}

interface ReceiptItemProps {
	item: OrderItem;
	sizes: typeof sizeStyles.medium;
	showModifiers: boolean;
	showNotes: boolean;
	showPrices: boolean;
	compactView: boolean;
	alignment: "left" | "center";
}

function ReceiptItem({
	item,
	sizes,
	showModifiers,
	showNotes,
	showPrices,
	compactView,
	alignment,
}: ReceiptItemProps) {
	const isRemoved = item.change_type === "removed";
	const isAdded = item.change_type === "added";
	// all removed components
	const removals =
		item.components
			?.filter((comp) => comp.is_base && comp.quantity_servings === 0)
			.map((comp) => comp.name) || [];

	// adds up all the prices of the item and its selections
	const price = calculateItemPrice(item as OrderItemInterface);

	return (
		<div className="flex flex-col gap-0.5">
			{/* Item name with quantity */}
			<div
				className={twMerge(
					"flex flex-row",
					alignment === "center" ? "justify-center gap-4" : "justify-between",
				)}>
				<div
					className={twMerge(
						"flex gap-2 items-baseline font-bold",
						isRemoved && "line-through text-gray-400",
						isAdded && "font-black",
					)}>
					<span className={sizes.itemQuantity}>{item.quantity} x</span>
					<span className={sizes.itemName}>{item.name}</span>
				</div>
				{showPrices && (
					<span
						className={twMerge(
							sizes.price,
							isRemoved && "line-through text-gray-400",
							isAdded && "font-black",
						)}>
						{formatPrice(price)}
					</span>
				)}
			</div>

			{/* Selections/Modifiers grouped by rule */}
			{showModifiers &&
				item.selections?.map((ruleSelection, rsIdx) => {
					const activeSelections = ruleSelection.selections.filter(
						(s) => s.quantity > 0,
					);
					if (activeSelections.length === 0) return null;

					return (
						<div
							key={rsIdx}
							className={twMerge("text-gray-600 ml-6", sizes.modifier)}>
							<span>
								<span className="font-medium">{ruleSelection.group_name}:</span>{" "}
								{compactView
									? activeSelections // renders them in comma separated list
											.map((selection) =>
												selection.quantity > 1
													? `${selection.quantity}x ${selection.name}`
													: selection.name,
											)
											.join(", ")
									: activeSelections // renders them in vertical bulletted list
											.map((selection) => (
												<div className="ml-2" key={selection.id}>
													{selection.quantity > 1
														? `• ${selection.quantity}x ${selection.name}`
														: `• ${selection.name}`}
												</div>
											))}
							</span>
						</div>
					);
				})}

			{/* Removals */}
			{showModifiers && removals.length > 0 && (
				<div className={twMerge("text-gray-600 ml-6", sizes.modifier)}>
					<span className="font-medium">Remove:</span> {removals.join(", ")}
				</div>
			)}

			{/* Item Notes/Comments */}
			{showNotes && item.comments && (
				<div className={twMerge("text-gray-500 ml-6", sizes.notes)}>
					<span className="font-medium">Comments:</span> {item.comments}
				</div>
			)}
		</div>
	);
}
