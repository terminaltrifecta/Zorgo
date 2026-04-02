"use client";

import { useCart } from "../../hooks/useCart";
import React, { useEffect, useRef, useState } from "react";
import { CartStore } from "@zorgo/universal/store";

const TIP_PRESETS = [10, 18, 20] as const;

export default function Tips() {
	const { total, tip: tipCentsFromStore } = useCart();
	const setTip = CartStore((s) => s.setTip);
	const [selectedTip, setSelectedTip] = useState<number | "custom" | null>(
		null,
	);
	const [customTipInput, setCustomTipInput] = useState("");
	const userTouched = useRef(false);
	const customInputRef = useRef<HTMLInputElement>(null);

	function markTouched() {
		userTouched.current = true;
	}

	function handleTipChange(tip: number) {
		setTip(tip);
	}

	function clearTip() {
		markTouched();
		setTip(0);
		setSelectedTip(null);
		setCustomTipInput("");
	}

	function handleCustomTipChange(text: string) {
		if (/^\d*\.?\d{0,2}$/.test(text)) {
			markTouched();
			setCustomTipInput(text);
			const n = Number(text);
			if (text === "" || text === ".") {
				handleTipChange(0);
			} else {
				handleTipChange(Math.round(n * 100));
			}
		}
	}

	useEffect(() => {
		if (userTouched.current || total === 0) return;
		const c = tipCentsFromStore ?? 0;
		if (c === 0) return;
		for (const p of TIP_PRESETS) {
			if (Math.round((total * p) / 100) === c) {
				setSelectedTip(p);
				return;
			}
		}
		setSelectedTip("custom");
		setCustomTipInput((c / 100).toFixed(2));
	}, [total, tipCentsFromStore]);

	if (total === 0) return null;

	return (
		<div className="flex flex-col gap-2">
			<div className="flex flex-wrap items-baseline justify-between gap-2">
				<h2 className="text-lg font-bold text-gray-800">Add a tip!</h2>
				<button
					type="button"
					onClick={clearTip}
					className="text-sm font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
				>
					No tip
				</button>
			</div>
			<p className="text-sm text-gray-600">
				100% of your tip goes towards supporting the staff preparing your order!
			</p>
			<div className="grid grid-cols-2 gap-2 md:grid-cols-4">
				{TIP_PRESETS.map((tip, index) => (
					<button
						key={index}
						type="button"
						aria-pressed={selectedTip === tip}
						onClick={() => {
							if (selectedTip === tip) {
								clearTip();
							} else {
								markTouched();
								setSelectedTip(tip);
								handleTipChange((total * tip) / 100);
							}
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
					aria-pressed={selectedTip === "custom"}
					onClick={() => {
						if (selectedTip === "custom") {
							customInputRef.current?.focus();
						} else {
							markTouched();
							setSelectedTip("custom");
						}
					}}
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
							ref={customInputRef}
							type="text"
							inputMode="decimal"
							placeholder="0.00"
							className="w-16 bg-transparent text-center text-sm outline-none"
							value={customTipInput}
							onChange={(e) => handleCustomTipChange(e.target.value)}
							onFocus={() => {
								markTouched();
								setSelectedTip("custom");
							}}
						/>
					</div>
				</button>
			</div>
		</div>
	);
}
