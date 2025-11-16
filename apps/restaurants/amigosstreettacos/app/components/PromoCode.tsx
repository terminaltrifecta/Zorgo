// currently unused. will be repelimeneted at some point

import React, { useState } from "react";
import Button from "./Button";

export default function PromoCode({
	onApply,
}: {
	onApply: (promoCode: string) => void;
}) {
	const [promoCode, setPromoCode] = useState("");

	return (
		<div className="max-w-md">
			<div className="text-sm text-slate-500 mb-1">Have a promo code?</div>
			<div className="flex gap-2 h-16">
				<input
					placeholder="ENTER PROMO CODE"
					className="normal-case flex-grow p-1 px-3 bg-white rounded-xl border border-slate-300 outline-none text-sm"
					onChange={(e) => onApply(e.target.value)}
				/>
				<Button
					variant="black"
					uppercase
					className="h-16 px-4 py-0"
					onClick={() => onApply(promoCode)}
				>
					Apply
				</Button>
			</div>
		</div>
	);
}
