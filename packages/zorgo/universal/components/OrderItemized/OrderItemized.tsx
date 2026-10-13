import React from "react";
import type { Order, Promotion } from "../../interfaces";
import { itemizeOrder } from "../../utils/priceUtils";
import { formatAddOnPrice, formatCateringLineLabel, formatPrice } from "../../utils/receiptUtils";
import { groupItemPortions } from "../../utils/portionUtils";

export { formatAddOnPrice, formatCateringLineLabel } from "../../utils/receiptUtils";

export interface OrderItemizedClasses {
	root: string;
	line: string;
	lineName: string;
	lineSublabel: string;
	linePrice: string;
	addOn: string;
	addOnName: string;
	addOnPrice: string;
	totalsRow: string;
	discountRow: string;
	totalRow: string;
}

export type OrderItemizedItemClasses = Partial<OrderItemizedClasses>;

/** Portable theme tokens, matching OrderStatus's defaults — see the comment there.
 *  discountRow keeps its literal green: a discount reads the same on any brand. */
export const ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES: OrderItemizedClasses = {
	root: "flex flex-col gap-1 min-w-0 text-foreground",
	line: "flex flex-col gap-1 py-2 border-b border-foreground/10 last:border-b-0",
	lineName: "text-sm font-semibold text-foreground",
	lineSublabel: "text-xs text-foreground/50",
	linePrice: "text-sm font-semibold text-foreground tabular-nums",
	addOn: "flex justify-between items-baseline gap-2 text-xs",
	addOnName: "text-foreground/60",
	addOnPrice: "text-foreground/40",
	totalsRow: "flex justify-between text-sm text-foreground/70",
	discountRow: "flex justify-between text-sm text-green-400",
	totalRow: "flex justify-between text-base font-bold text-foreground mt-2",
};

/**
 * A slot **replaces** its default rather than appending to it — see OrderStatus's
 * mergeOrderStatusItemClasses for why. The defaults are portable tokens, so most
 * callers pass nothing.
 */
export function mergeOrderItemizedItemClasses(overrides?: OrderItemizedItemClasses): OrderItemizedClasses {
	const slots = Object.fromEntries(Object.entries(overrides ?? {}).filter(([, v]) => v !== undefined));
	return { ...ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES, ...slots };
}

export interface OrderItemizedProps {
	order: Order;
	promotion?: Promotion;
	tip?: number;
	/** Per-slot Tailwind classes. Omitted slots keep the dark defaults above. */
	itemClasses?: OrderItemizedItemClasses;
}

/** The receipt: every line with its add-ons, plus the charge breakdown. Pure render from
 *  itemizeOrder(order) — never fetches, same contract as OrderStatus. */
export function OrderItemized({ order, promotion, tip = 0, itemClasses }: OrderItemizedProps) {
	const slots = mergeOrderItemizedItemClasses(itemClasses);
	const itemized = itemizeOrder(order, promotion, tip);
	// Same filter itemizeOrder applies to build `lines` — keeps this zip 1:1 by index.
	const activeItems = order.items.filter((item) => item.status !== "removed");

	return (
		<div className={slots.root}>
			{itemized.lines.map((line, i) => {
				const item = activeItems[i];
				const groups = item ? groupItemPortions(item) : [];
				const hasGroupDetails = groups.some(
					(group) =>
						group.selections.some((rs) => rs.selections.some((s) => s.quantity > 0)) ||
						group.additions.length > 0 ||
						group.removals.length > 0,
				);

				return (
					<div key={i} className={slots.line}>
						<div className="flex justify-between items-start gap-2">
							<div className="min-w-0">
								<p className={slots.lineName}>{line.name}</p>
								{line.perPerson ? (
									<p className={slots.lineSublabel}>{formatCateringLineLabel(line)}</p>
								) : (
									line.quantity > 1 && <p className={slots.lineSublabel}>×{line.quantity}</p>
								)}
							</div>
							<span className={slots.linePrice}>{formatPrice(line.lineTotal)}</span>
						</div>

						{/* Translated name(s), e.g. Arabic for Al Masgoof (PROJ-13) */}
						{item?.name_translations &&
							Object.values(item.name_translations).map((translated) => (
								<p key={translated} dir="rtl" className={slots.lineName}>
									{translated}
								</p>
							))}

						{(line.perPerson || hasGroupDetails) && (
							<div className="flex flex-col gap-1 mt-1">
								{line.perPerson && (
									<div className={slots.addOn}>
										<span className={slots.addOnName}>Base Price</span>
										<span className={slots.addOnPrice}>{`${formatPrice(line.basePrice)}/person`}</span>
									</div>
								)}
								{groups.map((group) => (
									<div key={group.portion ?? "whole"} className="flex flex-col gap-0.5">
										{/* A section heading only where sections exist — items with no
										    scheme render exactly as the old flat add-on list did. */}
										{!!item?.portion_scheme && (
											<div className={slots.addOnName}>
												{group.glyph ? `${group.glyph} ` : ""}
												{group.label}
											</div>
										)}
										{group.selections.map((ruleSelection) =>
											ruleSelection.selections
												.filter((selection) => selection.quantity > 0)
												.map((selection) => (
													<div key={selection.id} className={slots.addOn}>
														<span className={slots.addOnName}>
															{selection.quantity > 1
																? `${selection.quantity}x ${selection.name}`
																: selection.name}
														</span>
														<span className={slots.addOnPrice}>
															{formatAddOnPrice(
																{ name: selection.name, upcharge: selection.upcharge },
																line.perPerson,
															)}
														</span>
													</div>
												)),
										)}
										{group.additions.length > 0 && (
											<div className={slots.addOn}>
												<span className={slots.addOnName}>
													{group.additions.map((c) => c.name).join(", ")}
												</span>
											</div>
										)}
										{group.removals.length > 0 && (
											<div className={slots.addOn}>
												<span className={slots.addOnName}>
													Remove: {group.removals.map((c) => c.name).join(", ")}
												</span>
											</div>
										)}
									</div>
								))}
							</div>
						)}
					</div>
				);
			})}

			<div className="flex flex-col gap-1 mt-2">
				{itemized.discount > 0 && (
					<div className={slots.discountRow}>
						<span>Discount</span>
						<span>{`(${formatPrice(itemized.discount)})`}</span>
					</div>
				)}
				<div className={slots.totalsRow}>
					<span>Tax</span>
					<span>{formatPrice(itemized.tax)}</span>
				</div>
				{itemized.serviceFee > 0 && (
					<div className={slots.totalsRow}>
						<span>Service fee</span>
						<span>{formatPrice(itemized.serviceFee)}</span>
					</div>
				)}
				{itemized.deliveryFee > 0 && (
					<div className={slots.totalsRow}>
						<span>Delivery fee</span>
						<span>{formatPrice(itemized.deliveryFee)}</span>
					</div>
				)}
				{itemized.tip > 0 && (
					<div className={slots.totalsRow}>
						<span>Tip</span>
						<span>{formatPrice(itemized.tip)}</span>
					</div>
				)}
				<div className={slots.totalRow}>
					<span>Total</span>
					<span>{formatPrice(itemized.total)}</span>
				</div>
			</div>
		</div>
	);
}
