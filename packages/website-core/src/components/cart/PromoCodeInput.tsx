"use client";

import React, { useEffect, useState } from "react";
import { usePromotions } from "../../hooks/usePromotions";

export function PromoCodeInput() {
	const {
		promoCode: currentCode,
		applyPromo,
		removePromo,
		appliedPromo,
		discountAmount,
		error,
		loading,
	} = usePromotions();
	const [inputCode, setInputCode] = useState("");

	useEffect(() => {
		if (currentCode) setInputCode(currentCode);
	}, [currentCode]);

	const handleApply = () => {
		if (inputCode.trim()) applyPromo(inputCode.trim());
	};

	if (appliedPromo) {
		return (
			<div className="max-w-md w-full">
				<div className="text-sm text-slate-500 mb-1">Have a promo code?</div>
				<div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl p-3 min-h-[4rem]">
					<div className="flex flex-col">
						<span className="font-semibold text-green-700">
							{appliedPromo.name}
						</span>
						<span className="text-xs text-green-600">
							Applied: -${(discountAmount / 100).toFixed(2)}
						</span>
					</div>
					<button
						type="button"
						className="h-8 px-3 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
						onClick={() => {
							removePromo();
							setInputCode("");
						}}
					>
						Remove
					</button>
				</div>
				{error && <div className="text-red-500 text-xs mt-1 ml-1">{error}</div>}
			</div>
		);
	}

	return (
		<div className="max-w-md w-full">
			<div className="text-sm text-slate-500 mb-1">Have a promo code?</div>
			<div className="flex gap-2 min-h-[4rem]">
				<input
					value={inputCode}
					placeholder="ENTER PROMO CODE"
					className="normal-case flex-grow p-3 bg-white rounded-xl border border-slate-300 outline-none text-sm focus:ring-2 focus:ring-slate-400"
					onChange={(e) => setInputCode(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter") handleApply();
					}}
				/>
				<button
					type="button"
					className="h-full px-4 py-2 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
					onClick={handleApply}
					disabled={loading || !inputCode.trim()}
				>
					{loading ? "..." : "Apply"}
				</button>
			</div>
			{error && <div className="text-red-500 text-xs mt-1 ml-1">{error}</div>}
		</div>
	);
}
