"use client";

import { useCart } from "../../hooks/useCart";
import React, { useState } from "react";
import { CartStore } from "@zorgo/universal/store";

export default function Tips() {
	const tipValues = [10, 18, 20];

	const { total } = useCart();
	const setTip = CartStore((s) => s.setTip);
	const [selectedTip, setSelectedTip] = useState<number | "custom" | null>(null);
	const [customTipInput, setCustomTipInput] = useState("");

	function handleTipChange(tip: number) {
		setTip(tip);
	}

	function handleCustomTipChange(text: string) {
		if (/^\d*\.?\d{0,2}$/.test(text)) {
			setCustomTipInput(text);
			handleTipChange(Math.round(Number(text) * 100));
		}
	}

	if (total === 0) return null;

	return (
		<div className="flex flex-col gap-2">
			<h2 className="text-lg font-bold text-gray-800">Add a tip!</h2>
			<p className="text-sm text-gray-600">
				100% of your tip goes towards supporting the staff preparing your order!
			</p>
			<div className="grid grid-cols-2 gap-2 md:grid-cols-4">
				{tipValues.map((tip, index) => (
					<button
						key={index}
						type="button"
						onClick={() => {
							setSelectedTip(tip);
							handleTipChange((total * tip) / 100);
						}}
						className={`flex items-center justify-between rounded-xl px-6 py-2 ${
							selectedTip === tip
								? "bg-gray-900 text-white"
								: "border-2 border-gray-200 bg-gray-100 text-gray-700 hover:border-gray-300"
						}`}
					>
						<span className="font-bold">{tip}%</span>
						<span className="text-sm">
							${((total * tip) / 100 / 100).toFixed(2)}
						</span>
					</button>
				))}

				<button
					type="button"
					onClick={() => setSelectedTip("custom")}
					className={`flex items-center justify-between rounded-xl px-4 py-2 ${
						selectedTip === "custom"
							? "bg-gray-900 text-white"
							: "border-2 border-gray-200 text-gray-700 hover:border-gray-300"
					}`}
				>
					<span className="font-bold">Custom Tip</span>
					<div className="flex items-center justify-center">
						<span className="text-sm">$</span>
						<input
							type="text"
							inputMode="decimal"
							placeholder="0.00"
							className="w-16 bg-transparent text-center text-sm outline-none"
							value={customTipInput}
							onChange={(e) => handleCustomTipChange(e.target.value)}
							onFocus={() => setSelectedTip("custom")}
						/>
					</div>
				</button>
			</div>
		</div>
	);
}
