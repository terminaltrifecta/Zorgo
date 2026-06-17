"use client";

import { useState, useMemo } from "react";
import { NavArrowDown } from "iconoir-react";
import { PaymentPage, CartOrderSummary, calculateCharges } from "@zorgo-website-core";
import { CartStore } from "@zorgo/universal/store";

export default function Payment() {
	const [expanded, setExpanded] = useState(true);

	const workingOrder = CartStore((s) => s.workingOrder);
	const selectedPromotion = CartStore((s) => s.selectedPromotion);
	const tipCents = CartStore((s) => s.selectedTip ?? 0);

	const totalDollars = useMemo(() => {
		const { total } = calculateCharges(workingOrder, selectedPromotion ?? undefined);
		return (total + tipCents) / 100;
	}, [workingOrder, selectedPromotion, tipCents]);

	return (
		<PaymentPage reverseOrder>
			<div className="rounded-2xl border border-gray-200 bg-white p-4 h-fit">
				<button
					className="lg:hidden w-full flex items-center justify-between mb-2"
					onClick={() => setExpanded((v) => !v)}
					aria-expanded={expanded}
				>
					<span className="text-sm font-semibold text-slate-900">Order Summary</span>
					<div className="flex items-center gap-2">
						<span className="text-sm font-bold text-slate-900">
							${totalDollars.toFixed(2)}
						</span>
						<NavArrowDown
							className={`w-4 h-4 text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`}
							strokeWidth={2}
						/>
					</div>
				</button>

				<p className="hidden lg:block text-sm font-semibold text-slate-900 pb-2">
					Order Summary
				</p>

				<div className={expanded ? "" : "hidden lg:block"}>
					<CartOrderSummary
						showItems
						hideHeading
						feeNote="Includes 6% sales tax + 1.5% service fee"
					/>
				</div>
			</div>
		</PaymentPage>
	);
}
