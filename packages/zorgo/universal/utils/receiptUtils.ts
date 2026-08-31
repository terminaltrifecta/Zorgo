// Shared receipt presentation primitives used by both:
// - universal/web receipt component (Tailwind)
// - native receipt component (nativewind)

import type { OrderItem } from "../interfaces";
import type { ItemizedAddOn, ItemizedLine } from "./priceUtils";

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
		headerText: "text-lg",
		itemName: "text-2xl font-semibold",
		itemQuantity: "text-2xl",
		modifier: "text-xl",
		notes: "text-xl italic",
		price: "text-xl",
		total: "text-xl font-bold",
		footer: "text-xl",
	},
};

export const fontFamilyMap = {
	"sans-serif": "font-sans",
	serif: "font-serif",
	monospace: "font-mono",
};

export function formatPrice(cents: number): string {
	return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function formatPhone(phone: string): string {
	const digits = (phone || "").replace(/\D/g, "");
	if (digits.length === 10) {
		return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
	}
	return phone || "";
}

export function formatCateringLineLabel(line: ItemizedLine): string {
	return `${line.quantity} guests × ${formatPrice(line.unitPrice)}/person`;
}

export function formatAddOnPrice(addOn: ItemizedAddOn, perPerson?: boolean | null): string {
	if (addOn.upcharge <= 0) return "included";
	return `+${formatPrice(addOn.upcharge)}${perPerson ? "/person" : ""}`;
}