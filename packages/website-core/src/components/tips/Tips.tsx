"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CartStore } from "@zorgo/universal/store";
import { calculateCharges } from "@zorgo/universal/utils/priceUtils";
import { useCheckoutToneStyles } from "../checkout/CheckoutToneContext";

const TIP_PRESETS = [10, 18, 20] as const;

export default function Tips() {
	const t = useCheckoutToneStyles();
	const workingOrder = CartStore((s) => s.workingOrder);
	const selectedPromotion = CartStore((s) => s.selectedPromotion);
	const tipCentsFromStore = CartStore((s) => s.selectedTip);
	const setTip = CartStore((s) => s.setTip);
	const total = useMemo(
		() => calculateCharges(workingOrder, selectedPromotion ?? undefined).total,
		[workingOrder, selectedPromotion],
	);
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
				<h2 className={t.tipsTitle}>Add a tip!</h2>
				<button type="button" onClick={clearTip} className={t.tipsClear}>
					No tip
				</button>
			</div>
			<p className={t.tipsHelp}>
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
						className={
							selectedTip === tip ? t.tipBtnOn : t.tipBtnOff
						}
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
					className={
						selectedTip === "custom" ? t.tipBtnOn : t.tipBtnOff
					}
				>
					<span className="font-bold">Custom Tip</span>
					<div className="flex items-center justify-center">
						<span className="text-sm">$</span>
						<input
							ref={customInputRef}
							type="text"
							inputMode="decimal"
							placeholder="0.00"
							className={t.tipCustomInput}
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
