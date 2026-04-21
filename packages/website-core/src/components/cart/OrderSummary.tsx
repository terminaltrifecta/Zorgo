"use client";

import React from "react";
import type { Promotion } from "@zorgo/universal/interfaces";
import { useCheckoutToneStyles } from "../checkout/CheckoutToneContext";

export interface OrderSummaryProps {
	subtotalDollars: number;
	discountDollars: number;
	taxAndFeesDollars: number;
	tipDollars: number;
	totalDollars: number;
	appliedPromo: Promotion | null;
	discountAmountCents: number;
	/** Base delivery fee in dollars. Shown when > 0. */
	deliveryFeeDollars?: number;
	/** Per-mile distance surcharge in dollars (beyond the free radius). Shown when > 0. */
	deliverySurchargeDollars?: number;
}

export function OrderSummary({
	subtotalDollars,
	discountDollars,
	taxAndFeesDollars,
	tipDollars,
	totalDollars,
	appliedPromo,
	discountAmountCents,
	deliveryFeeDollars = 0,
	deliverySurchargeDollars = 0,
}: OrderSummaryProps) {
	const t = useCheckoutToneStyles();

	// Base fee excludes the per-mile surcharge so it displays separately.
	const baseFeeOnlyDollars = deliveryFeeDollars - deliverySurchargeDollars;

	return (
		<div className="space-y-1">
			<h3 className={t.orderSummaryH3}>Order summary</h3>
			<div className={t.orderRow}>
				<span>Subtotal:</span>
				<span>${subtotalDollars.toFixed(2)}</span>
			</div>

			{appliedPromo && discountAmountCents > 0 && (
				<div className={t.orderDiscountRow}>
					<span>
						Discount{" "}
						{appliedPromo.promo_code
							? `(${appliedPromo.promo_code})`
							: `(${appliedPromo.name})`}
						:
					</span>
					<span>-${discountDollars.toFixed(2)}</span>
				</div>
			)}

			{appliedPromo && discountAmountCents === 0 && (
				<div className={t.orderAmberNote}>
					<span>Promotion &quot;{appliedPromo.name}&quot; applied (no discount)</span>
				</div>
			)}

			<div className={`${t.orderRow} mt-2`}>
				<span>Taxes and Fees:</span>
				<span>${taxAndFeesDollars.toFixed(2)}</span>
			</div>

			{baseFeeOnlyDollars > 0 && (
				<div className={`${t.orderRow} mt-2`}>
					<span>Delivery fee:</span>
					<span>${baseFeeOnlyDollars.toFixed(2)}</span>
				</div>
			)}

			{deliverySurchargeDollars > 0 && (
				<div className={`${t.orderRow} mt-1`}>
					<span>Distance surcharge:</span>
					<span>${deliverySurchargeDollars.toFixed(2)}</span>
				</div>
			)}

			{tipDollars > 0 && (
				<div className={`${t.orderRow} mt-2`}>
					<span>Tip:</span>
					<span>${tipDollars.toFixed(2)}</span>
				</div>
			)}

			<div className={t.orderTotalRow}>
				<span>Total:</span>
				<span>${totalDollars.toFixed(2)}</span>
			</div>
		</div>
	);
}
