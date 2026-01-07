import { useCart } from "../../hooks/useCart";
import React, { useMemo, useState } from "react";
import { setTip } from "@zorgo/universal/store/CartStore";

export default function Tips() {
	const tipValues = [10, 18, 20]; // percentage of tip reccomendations

	const { total } = useCart();
	const [selectedTip, setSelectedTip] = useState<number | "custom" | null>(
		null
	);
	const [customTipInput, setCustomTipInput] = useState("");

	function handleTipChange(tip: number) {
		console.log("[UI] handling tip change", tip);
		setTip(tip);
	}

	function handleCustomTipChange(text: string) {
		// Allow only numbers and one decimal point
		console.log("[UI] handling custom tip change", text);

		if (/^\d*\.?\d{0,2}$/.test(text)) {
			setCustomTipInput(text);
			handleTipChange(Math.round(Number(text)*100));
		}
	}

	if (total === 0) return null;

	return (
		<div className="flex flex-col gap-2">
			<h2 className="text-lg text-fontColor text-bold">Add a tip!</h2>
			<h3 className="text-lg text-fontColor">
				100% of your tip goes towards supporting the staff preparing your order!
			</h3>
			<div className="grid grid-cols-2 md:grid-cols-4 gap-2">
				{tipValues.map((tip, index) => (
					<button
						key={index}
						onClick={() => {
							setSelectedTip(tip);
							handleTipChange((total * tip) / 100);
						}}
						className={`flex justify-between items-center rounded-xl px-6 py-2 ${
							selectedTip === tip
								? "bg-amigosred text-white"
								: "bg-gray-100 border-2 border-gray-200 text-gray-700"
						}`}>
						<div className="text-lg text-fontColor font-bold">{tip}%</div>
						<div className="text-sm text-fontColor">
							${((total * tip) / 100 / 100).toFixed(2)}
						</div>
					</button>
				))}

				<button
					onClick={() => setSelectedTip("custom")}
					className={`flex justify-between items-center rounded-xl px-4 py-2 ${
						selectedTip === "custom"
							? "bg-amigosred text-white border-none"
							: "border-2 border-gray-200 text-gray-700"
					}`}>
					<div
						className={`text-lg font-bold ${
							selectedTip === "custom" ? "text-white" : "text-fontColor"
						}`}>
						Custom Tip
					</div>
					<div className="flex flex-row items-center justify-center">
						<span
							className={`text-sm ${
								selectedTip === "custom" ? "text-white" : "text-fontColor"
							}`}>
							$
						</span>
						<input
							type="text"
							inputMode="decimal"
							placeholder="0.00"
							className={`text-sm text-center bg-transparent outline-none w-16 ${
								selectedTip === "custom"
									? "text-white placeholder-white"
									: "text-fontColor placeholder-gray-400"
							}`}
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
