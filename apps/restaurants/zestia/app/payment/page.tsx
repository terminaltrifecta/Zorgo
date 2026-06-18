"use client";

import { PaymentPage, CartOrderSummary } from "@zorgo-website-core";

export default function Payment() {
	return (
		<PaymentPage reverseOrder>
			<div className="rounded-2xl border border-stone-200 border-l-4 border-l-zestia-red-500 bg-white p-4 h-full flex flex-col">
				<p className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-1">
					Catering Order
				</p>
				<h3 className="text-base font-semibold text-slate-900 mb-3">Order Summary</h3>
				<CartOrderSummary
					showItems
					hideHeading
					feeNote="Includes 6% sales tax + 1.5% service fee"
					totalsClassName="pt-3 mt-3 border-t border-stone-200"
				/>
			</div>
		</PaymentPage>
	);
}
