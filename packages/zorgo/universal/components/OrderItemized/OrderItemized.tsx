import type { Order, Promotion } from "../../interfaces";
import { itemizeOrder, type ItemizedAddOn, type ItemizedLine } from "../../utils/priceUtils";
import { formatPrice } from "../../utils/receiptUtils";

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

/** ztech's dark chrome, matching OrderStatus's defaults — a caller that passes none is unchanged. */
export const ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES: OrderItemizedClasses = {
	root: "flex flex-col gap-1 min-w-0 text-white",
	line: "flex flex-col gap-1 py-2 border-b border-white/10 last:border-b-0",
	lineName: "text-sm font-semibold text-white",
	lineSublabel: "text-xs text-white/50",
	linePrice: "text-sm font-semibold text-white tabular-nums",
	addOn: "flex justify-between items-baseline gap-2 text-xs",
	addOnName: "text-white/60",
	addOnPrice: "text-white/40",
	totalsRow: "flex justify-between text-sm text-white/70",
	discountRow: "flex justify-between text-sm text-green-400",
	totalRow: "flex justify-between text-base font-bold text-white mt-2",
};

/**
 * A slot **replaces** its default rather than appending to it — see OrderStatus's
 * mergeOrderStatusItemClasses for why (a restaurant site's Tailwind only scans
 * dist/components.mjs, so a class named only in the defaults never reaches it).
 */
export function mergeOrderItemizedItemClasses(overrides?: OrderItemizedItemClasses): OrderItemizedClasses {
	const slots = Object.fromEntries(Object.entries(overrides ?? {}).filter(([, v]) => v !== undefined));
	return { ...ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES, ...slots };
}

export function formatCateringLineLabel(line: ItemizedLine): string {
	return `${line.quantity} guests × ${formatPrice(line.unitPrice)}/person`;
}

export function formatAddOnPrice(addOn: ItemizedAddOn, perPerson?: boolean | null): string {
	if (addOn.upcharge <= 0) return "included";
	return `+${formatPrice(addOn.upcharge)}${perPerson ? "/person" : ""}`;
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

	return (
		<div className={slots.root}>
			{itemized.lines.map((line, i) => (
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
					{line.addOns.length > 0 && (
						<div className="flex flex-col gap-0.5 mt-1">
							{line.addOns.map((addOn, j) => (
								<div key={j} className={slots.addOn}>
									<span className={slots.addOnName}>{addOn.name}</span>
									<span className={slots.addOnPrice}>{formatAddOnPrice(addOn, line.perPerson)}</span>
								</div>
							))}
						</div>
					)}
				</div>
			))}

			<div className="flex flex-col gap-1 mt-2">
				<div className={slots.totalsRow}>
					<span>Subtotal</span>
					<span>{formatPrice(itemized.subtotal)}</span>
				</div>
				{itemized.discount > 0 && (
					<div className={slots.discountRow}>
						<span>Discount</span>
						<span>-{formatPrice(itemized.discount)}</span>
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
