"use client";

import { useCart } from "@zorgo/universal/hooks/hooks";
import { cn, money } from "../ItemForm/classes";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** Subtotal, discount, tax, service fee, delivery fee, total. */
export function OrderTotals({
	slots = CHECKOUT_FORM_SLOTS,
}: {
	slots?: CheckoutFormSlots;
}) {
	const { subtotal, discount, tax, serviceFee, deliveryFee, total } = useCart();

	return (
		<div className={cn(slots.totals, slots.surface)}>
			<div className={slots.totalsRow}>
				<span>Subtotal</span>
				<span>{money(subtotal)}</span>
			</div>
			{discount > 0 && (
				<div className={slots.totalsRow}>
					<span>Discount</span>
					<span>{money(-discount)}</span>
				</div>
			)}
			<div className={slots.totalsRow}>
				<span>Tax</span>
				<span>{money(tax)}</span>
			</div>
			{serviceFee > 0 && (
				<div className={slots.totalsRow}>
					<span>Service fee</span>
					<span>{money(serviceFee)}</span>
				</div>
			)}
			{deliveryFee > 0 && (
				<div className={slots.totalsRow}>
					<span>Delivery fee</span>
					<span>{money(deliveryFee)}</span>
				</div>
			)}
			<div className={slots.totalsDivider} />
			<div className={slots.totalsTotalRow}>
				<span>Total</span>
				<span>{money(total)}</span>
			</div>
		</div>
	);
}
