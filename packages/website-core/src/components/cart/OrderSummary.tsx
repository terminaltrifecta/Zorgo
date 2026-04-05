"use client";

import React from "react";
import type { Promotion } from "@zorgo/universal/interfaces";

export interface OrderSummaryProps {
	subtotalDollars: number;
	discountDollars: number;
	taxAndFeesDollars: number;
	tipDollars: number;
	totalDollars: number;
	appliedPromo: Promotion | null;
	discountAmountCents: number;
}

export function OrderSummary({
	subtotalDollars,
	discountDollars,
	taxAndFeesDollars,
	tipDollars,
	totalDollars,
	appliedPromo,
	discountAmountCents,
}: OrderSummaryProps) {
	return (
		<div className="space-y-1">
			<h3 className="text-sm font-semibold text-slate-900 pb-2">Order summary</h3>
			<div className="text-sm text-slate-500 flex justify-between">
				<span>Subtotal:</span>
				<span>${subtotalDollars.toFixed(2)}</span>
			</div>

			{appliedPromo && discountAmountCents > 0 && (
				<div className="text-sm font-semibold text-green-600 flex justify-between py-1 border-b border-green-200">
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
				<div className="text-xs text-amber-600 flex justify-between py-1">
					<span>Promotion &quot;{appliedPromo.name}&quot; applied (no discount)</span>
				</div>
			)}

			<div className="text-sm text-slate-500 flex justify-between mt-2">
				<span>Taxes and Fees:</span>
				<span>${taxAndFeesDollars.toFixed(2)}</span>
			</div>

			{tipDollars > 0 && (
				<div className="text-sm text-slate-500 flex justify-between mt-2">
					<span>Tip:</span>
					<span>${tipDollars.toFixed(2)}</span>
				</div>
			)}

			<div className="text-lg font-bold flex justify-between mt-2 pt-2 border-t border-slate-200">
				<span>Total:</span>
				<span>${totalDollars.toFixed(2)}</span>
			</div>
		</div>
	);
}
