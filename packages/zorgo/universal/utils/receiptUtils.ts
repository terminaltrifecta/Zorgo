// Shared receipt presentation primitives used by both:
// - universal/web receipt component (Tailwind)
// - native receipt component (nativewind)

import type { OrderItem } from "../interfaces";

export const sizeStyles = {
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

export const fontFamilyMap = {
	"sans-serif": "font-sans",
	serif: "font-serif",
	monospace: "font-mono",
};

export function formatPrice(cents: number): string {
	return `$${(cents / 100).toFixed(2)}`;
}

export function formatPhone(phone: string): string {
	const digits = (phone || "").replace(/\D/g, "");
	if (digits.length === 10) {
		return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
	}
	return phone || "";
}

const RECEIPT_CHANGE_RANK: Record<string, number> = {
	added: 0,
	unchanged: 1,
	removed: 2,
};

/** Put new items first, then unchanged, then removed so “added” is obvious and strike-throughs stay at the bottom. */
export function sortReceiptLineItems<
	T extends { change_type?: OrderItem["change_type"] | null },
>(items: T[]): T[] {
	return [...items].sort(
		(a, b) =>
			(RECEIPT_CHANGE_RANK[String(a.change_type ?? "unchanged")] ?? 1) -
			(RECEIPT_CHANGE_RANK[String(b.change_type ?? "unchanged")] ?? 1),
	);
}

type ReceiptLineKeySource = Pick<
	OrderItem,
	"item_id" | "order_item_id" | "lineage_code"
>;

/**
 * Stable key for receipt rows — `item_id` + index is unsafe when the list reorders
 * after edits (React can reuse the wrong row). Prefer DB ids / lineage.
 */
export function receiptLineItemKey(item: ReceiptLineKeySource, index: number): string {
	const oid = item.order_item_id;
	if (oid != null && oid > 0) {
		return `oi-${oid}`;
	}
	if (item.lineage_code) {
		return `ln-${item.lineage_code}`;
	}
	return `i${item.item_id}-${index}`;
}
