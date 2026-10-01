import React from "react";
import { twMerge } from "tailwind-merge";
import {
	ReceiptConfig,
	OrderConfig,
	OrderItemSchema,
	ChargeSchema,
} from "../schemas";
import { z } from "zod";
import { format } from "date-fns";
import type {
	Charge as ChargeInterface,
	OrderItem as OrderItemInterface,
} from "../interfaces";
import {
	aggergateCharges,
	calculateItemPrice,
	getSuccessfulCharges,
} from "../utils/priceUtils";
import { formatDueTime, getOrderDueTime, getOrderMethod, orderRef } from "../utils/orderUtils";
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
	tableDisplay?: string;
}

export default function Receipt({ order, config, logo, tableDisplay }: ReceiptProps) {
	const { global, header, body, footer } = config;
	const sizes = sizeStyles[global.base_font_size];
	const fontFamily = fontFamilyMap[global.font_family];
	const alignment =
		global.text_alignment === "center" ? "text-center" : "text-left";

	const dueAt = getOrderDueTime(order);
	const receiptItems = order.items;

	// Successful charges only — must match POS OrderSummary (pending rows were inflating totals).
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
		footer.show_tax_breakdown && footer.show_service_fee && serviceFeeCents > 0;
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
		<div
			className={twMerge(
				"bg-gray-100 text-black rounded-2xl flex flex-col w-full max-h-[80vh] overflow-y-auto",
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
							{orderRef(order)}
						</span>
					)}
					{order.items.some((i) => i.status === "removed") && (
						<span
							className={twMerge(sizes.headerText, "font-black text-red-700")}>
							MODIFIED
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
						{tableDisplay && (
							<div className="text-gray-600 truncate">Table {tableDisplay}</div>
						)}
					</div>
				)}

				{/* Delivery address — ungated: the driver needs it regardless of receipt config. */}
				{!!order.delivery_address && (
					<div className={sizes.headerText}>
						<div className="font-bold">Deliver to</div>
						<div>{order.delivery_address}</div>
					</div>
				)}

				{/* Customer Name */}
				{header.show_time_info && (
					<div className={sizes.headerText}>
						<div className="text-gray-600">
							Placed {format(order.time_placed, "MM/dd/yyyy h:mm a")}
						</div>
						<div className="text-gray-600">Due {formatDueTime(dueAt, new Date(order.time_placed))}</div>
					</div>
				)}
			</div>

			{/* Divider */}
			<div className="border-t border-gray-300" />

			{/* Body Section - Items */}
			<div className="flex flex-col gap-3">
				{receiptItems.map((item, idx) => (
					<React.Fragment key={`${item.item_id}-${idx}`}>
						<ReceiptItem
							item={item}
							sizes={sizes}
							showModifiers={body.show_modifiers}
							showNotes={body.show_item_notes}
							showPrices={body.show_prices}
							compactView={body.compact_view}
							alignment={global.text_alignment}
						/>
						<div className="border-t border-gray-300" />
					</React.Fragment>
				))}
			</div>

			{/* Footer Section - Totals */}
			<div className="flex flex-col gap-1">
				{footer.show_tax_breakdown && footer.show_subtotal && (
					<div className={twMerge("flex justify-between", sizes.price)}>
						<span>Subtotal</span>
						<span>{formatPrice(charge.subtotal)}</span>
					</div>
				)}
				{footer.show_tax_breakdown && footer.show_tax && (
					<div
						className={twMerge(
							"flex justify-between",
							sizes.price,
							"text-gray-600",
						)}>
						<span>{taxRowLabel}</span>
						<span>{formatPrice(taxRowCents)}</span>
					</div>
				)}
				{showServiceFeeRow && (
					<div
						className={twMerge(
							"flex justify-between",
							sizes.price,
							"text-gray-600",
						)}>
						<span>Service fee</span>
						<span>{formatPrice(serviceFeeCents)}</span>
					</div>
				)}
				{showDeliveryFeeRow && (
					<div
						className={twMerge(
							"flex justify-between",
							sizes.price,
							"text-gray-600",
						)}>
						<span>Delivery fee</span>
						<span>{formatPrice(deliveryFeeCents)}</span>
					</div>
				)}
				{footer.show_tax_breakdown &&
					footer.show_tip &&
					!footer.show_suggested_tips &&
					!footer.show_customer_signature &&
					(charge.tip ?? 0) > 0 && (
						<div
							className={twMerge(
								"flex justify-between",
								sizes.price,
								"text-gray-600",
							)}>
							<span>Tip</span>
							<span>{formatPrice(charge.tip ?? 0)}</span>
						</div>
					)}
				{footer.show_suggested_tips &&
					!footer.show_customer_signature &&
					(footer.suggested_tip_percentages?.length ?? 0) > 0 && (
						<div
							className={twMerge(
								"my-1 flex flex-col gap-1 rounded-lg border border-gray-400 p-2",
							)}>
							{footer.suggested_tip_percentages!.map((pct, i) => (
								<div
									key={`sug-${i}-${pct}`}
									className={twMerge(
										"flex justify-between",
										sizes.price,
										"text-gray-600",
									)}>
									<span>Suggested tip ({Math.round(pct * 100)}%)</span>
									<span>{formatPrice(Math.round(charge.subtotal * pct))}</span>
								</div>
							))}
						</div>
					)}
				{footer.show_grand_total && !footer.show_customer_signature && (
					<div
						className={twMerge(
							"flex items-baseline gap-2",
							sizes.total,
							global.text_alignment === "center"
								? "justify-center"
								: "justify-end",
						)}>
						<span>{footer.total_line_label}</span>
						<span>{formatPrice(charge.total)}</span>
					</div>
				)}

				{footer.show_customer_signature && (
					<div
						className={twMerge(
							"mt-2 flex flex-col gap-2 border border-gray-800 p-2",
						)}>
						<div className={twMerge(sizes.price, "font-black text-black")}>
							Tip &amp; total (customer)
						</div>
						{footer.show_suggested_tips &&
							(footer.suggested_tip_percentages?.length ?? 0) > 0 && (
								<div className="flex flex-col gap-1.5">
									{footer.suggested_tip_percentages!.map((pct, i) => {
										const tipAmt = Math.round(charge.subtotal * pct);
										const totalWithTip = amountBeforeGratuity + tipAmt;
										return (
											<div
												key={`sig-sug-${i}-${pct}`}
												className="flex flex-row items-start gap-2">
												<span className={twMerge(sizes.price, "text-black")}>
													☐
												</span>
												<div className="min-w-0 flex-1 flex flex-col gap-0.5">
													<div className="flex flex-row flex-wrap justify-between gap-x-2">
														<span
															className={twMerge(
																sizes.price,
																"shrink text-black",
															)}>
															{`${Math.round(pct * 100)}% tip (${formatPrice(tipAmt)})`}
														</span>
														<span
															className={twMerge(
																sizes.price,
																"font-semibold text-black",
															)}>
															Total {formatPrice(totalWithTip)}
														</span>
													</div>
												</div>
											</div>
										);
									})}
								</div>
							)}
						<div className="mt-1 flex flex-col gap-2">
							<div className="flex flex-row items-end gap-2">
								<span className={twMerge(sizes.price, "shrink-0 text-black")}>
									Custom tip: $
								</span>
								<div className="min-h-[14px] min-w-0 flex-1 border-b border-black" />
							</div>
							<div className="flex flex-row items-end gap-2">
								<span className={twMerge(sizes.price, "shrink-0 text-black")}>
									Grand total (write amount): $
								</span>
								<div className="min-h-[14px] min-w-0 flex-1 border-b border-black" />
							</div>
						</div>
						<div className="mt-2 flex flex-col gap-2 border-t border-gray-400 pt-2">
							<div className={twMerge(sizes.footer, "text-black leading-snug")}>
								{footer.customer_signature_agreement}
							</div>
							<div className="flex flex-row items-end gap-2">
								<span className={twMerge(sizes.price, "shrink-0 text-black")}>
									Signature:
								</span>
								<div className="min-h-[18px] min-w-0 flex-1 border-b border-black" />
							</div>
						</div>
					</div>
				)}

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
	const isRemoved = item.status === "removed";
	// all removed components
	const removals =
		item.components
			?.filter((comp) => comp.quantity_servings <= 0)
			.map((comp) => comp.name) || [];

	// adds up all the prices of the item and its selections
	const price = calculateItemPrice(item as OrderItemInterface);

	return (
		<div className="flex flex-col gap-0.5">
			{isRemoved && (
				<div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
					Removed
				</div>
			)}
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
					)}>
					<span className={sizes.itemQuantity}>{item.quantity} x</span>
					<span className={sizes.itemName}>{item.name}</span>
				</div>
				{showPrices && (
					<span
						className={twMerge(
							sizes.price,
							isRemoved && "line-through text-gray-400",
						)}>
						{formatPrice(price)}
					</span>
				)}
			</div>

			{/* Translated name(s), e.g. Arabic for Al Masgoof (PROJ-13) */}
			{item.name_translations &&
				Object.values(item.name_translations).map((translated) => (
					<div key={translated} dir="rtl" className={twMerge(sizes.itemName, "font-bold")}>
						{translated}
					</div>
				))}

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
