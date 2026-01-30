import React from "react";
import { twMerge } from "tailwind-merge";
import {
	ReceiptConfig,
	OrderConfig,
	OrderItemSchema,
	ChargeSchema,
} from "../schemas";
import { z } from "zod";
import { addMinutes, format, isValid } from "date-fns";
import { aggergateCharges, calculateItemPrice } from "../utils/priceUtils";
import { getOrderMethod } from "../utils/orderUtils";

type OrderItem = z.infer<typeof OrderItemSchema>;

interface ReceiptProps {
	order: OrderConfig;
	config: ReceiptConfig;
	logo?: string;
}

// Font size heuristics - affects overall receipt "feel"
const sizeStyles = {
	small: {
		container: "p-3 gap-2",
		orderNumber: "text-3xl",
		headerText: "text-xs",
		itemName: "text-sm font-semibold",
		itemQuantity: "text-sm",
		modifier: "text-xs",
		notes: "text-xs italic",
		price: "text-sm",
		total: "text-base font-bold",
		footer: "text-xs",
	},
	medium: {
		container: "p-4 gap-3",
		orderNumber: "text-4xl",
		headerText: "text-sm",
		itemName: "text-base font-semibold",
		itemQuantity: "text-base",
		modifier: "text-sm",
		notes: "text-sm italic",
		price: "text-base",
		total: "text-lg font-bold",
		footer: "text-sm",
	},
	large: {
		container: "p-6 gap-4",
		orderNumber: "text-5xl",
		headerText: "text-base",
		itemName: "text-lg font-semibold",
		itemQuantity: "text-lg",
		modifier: "text-base",
		notes: "text-base italic",
		price: "text-lg",
		total: "text-xl font-bold",
		footer: "text-base",
	},
};

const fontFamilyMap = {
	"sans-serif": "font-sans",
	serif: "font-serif",
	monospace: "font-mono",
};

function formatPrice(cents: number): string {
	return `$${(cents / 100).toFixed(2)}`;
}

function formatPhone(phone: string): string {
	const digits = (phone || "").replace(/\D/g, "");
	if (digits.length === 10) {
		return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
	}
	return phone || "";
}

export default function Receipt({ order, config, logo }: ReceiptProps) {
	const { global, header, body, footer } = config;
	const sizes = sizeStyles[global.base_font_size];
	const fontFamily = fontFamilyMap[global.font_family];
	const alignment =
		global.text_alignment === "center" ? "text-center" : "text-left";

	const source =
		// supports both OrderStore-enriched orders and raw orders
		(order as any)?.meta?.source ||
		getOrderMethod(order.method_id) ||
		`Method ${order.method_id ?? "-"}`;

	const dueAt = (() => {
		// preferred: DB time_requested is a timestamp (Date)
		const tr = order.time_requested as unknown;
		if (tr instanceof Date && isValid(tr)) return tr;
		if (typeof tr === "string" || typeof tr === "number") {
			const parsed = new Date(tr as any);
			if (isValid(parsed)) return parsed;
		}
		// fallback: 20 minutes after placed
		return addMinutes(order.time_placed, 20);
	})();

	// Calculate totals from charges
	// TODO: Before we move into different states, pull the tax from a shared source
	const hasCharges = Array.isArray(order.charges) && order.charges.length > 0;
	const charge = hasCharges
		? aggergateCharges(order.charges)
		: ChargeSchema.parse({
				id: -1,
				total: order.subtotal + Math.floor(order.subtotal * 0.06),
				subtotal: order.subtotal,
				tax: Math.floor(order.subtotal * 0.06),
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
					{header.show_logo && logo && global.text_alignment !== "center" && (
						<img src={logo} alt="Logo" className="w-12 h-12 object-contain" />
					)}
				</div>

				{/* Customer Name */}
				{header.show_customer_name && (
					<div className={sizes.headerText}>
						<div className="font-medium">
							{order.customer.first_name} {order.customer.last_name}{" "}
							<span className="text-gray-500">- {source}</span>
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
						<div className="text-gray-600">
							Due {format(dueAt, "h:mm a")}
						</div>
					</div>
				)}
			</div>

			{/* Divider */}
			<div className="border-t border-gray-300" />

			{/* Body Section - Items */}
			<div className="flex flex-col gap-3">
				{order.items.map((item, idx) => (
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
				))}
			</div>

			{/* Divider */}
			<div className="border-t border-gray-300" />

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
	// all removed components
	const removals =
		item.components
			?.filter((comp) => comp.is_base && comp.quantity_servings === 0)
			.map((comp) => comp.name) || [];

	// adds up all the prices of the item and its selections
	const price = calculateItemPrice(item);

	return (
		<div className="flex flex-col gap-0.5">
			{/* Item name with quantity */}
			<div
				className={twMerge(
					"flex flex-row",
					alignment === "center" ? "justify-center gap-4" : "justify-between",
				)}>
				<div className="flex gap-2 items-baseline">
					<span className={sizes.itemQuantity}>{item.quantity}</span>
					<span className={sizes.itemName}>{item.name}</span>
				</div>
				{showPrices && (
					<span className={sizes.price}>{formatPrice(price)}</span>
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
