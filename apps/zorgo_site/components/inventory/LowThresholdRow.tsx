"use client";

import { useEffect, useState } from "react";
import { InventoryStore, supabase } from "@zorgo";
import type { InventoryReferenceType } from "@zorgo/universal/interfaces";
import { Button } from "@/components/ui/button";
import { Input as ShadInput } from "@/components/ui/input";

interface Props {
	locationId: number;
	referenceType: InventoryReferenceType;
	referenceId: number;
	displayUnit: string | null;
	gramsPerUnit: number | null;
}

const FIELD =
	"rounded-xl bg-lighterBg border-2 border-transparent text-white placeholder:text-white/40 focus:border-faintWhite h-9";
const SAVE_BTN = "bg-white text-primaryBg hover:opacity-90 h-9 px-4";

export function LowThresholdRow({ locationId, referenceType, referenceId, displayUnit, gramsPerUnit }: Props) {
	const [grams, setGrams] = useState<number | null>(null);
	const [input, setInput] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const hasConversion = gramsPerUnit != null && gramsPerUnit > 0 && displayUnit !== "g";
	const unit = hasConversion ? displayUnit ?? "g" : "g";

	useEffect(() => {
		let cancelled = false;
		(async () => {
			const table = referenceType === "ingredient" ? "location_ingredients" : "location_components";
			const idCol = referenceType === "ingredient" ? "location_ingredient_id" : "location_component_id";
			const { data } = await supabase
				.from(table)
				.select("low_threshold")
				.eq(idCol, referenceId)
				.maybeSingle();
			if (cancelled) return;
			const value = data?.low_threshold ?? null;
			setGrams(value);
			if (value == null || value === 0) {
				setInput("");
			} else {
				const display = hasConversion ? value / (gramsPerUnit as number) : value;
				setInput(display % 1 === 0 ? String(display) : display.toFixed(1));
			}
		})();
		return () => { cancelled = true; };
	}, [referenceType, referenceId, gramsPerUnit, hasConversion]);

	const save = async () => {
		setError(null);
		const trimmed = input.trim();
		let toSend: number | null = null;
		if (trimmed.length > 0) {
			const parsed = parseFloat(trimmed);
			if (isNaN(parsed) || parsed < 0) { setError("Enter a valid number."); return; }
			toSend = hasConversion ? parsed * (gramsPerUnit as number) : parsed;
		}
		setSaving(true);
		const result = await InventoryStore.getState().setLowThreshold({
			locationId, referenceType, referenceId, lowThreshold: toSend,
		});
		setSaving(false);
		if (!result.ok) { setError(result.error ?? "Failed to save."); return; }
		setGrams(toSend);
	};

	const isDirty = (() => {
		const trimmed = input.trim();
		if (trimmed.length === 0) return grams != null && grams > 0;
		const parsed = parseFloat(trimmed);
		if (isNaN(parsed)) return true;
		const asGrams = hasConversion ? parsed * (gramsPerUnit as number) : parsed;
		return asGrams !== (grams ?? 0);
	})();

	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-center justify-between">
				<p className="text-sm font-medium text-white">Custom low threshold</p>
				<p className="text-xs text-white/50">{grams && grams > 0 ? "Custom" : "Auto"}</p>
			</div>
			<div className="flex gap-2">
				<div className="relative flex-1">
					<ShadInput
						className={`${FIELD} pr-12`}
						type="number"
						placeholder="Auto"
						value={input}
						onChange={(e) => setInput(e.target.value)}
						min={0}
						step="any"
					/>
					<span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-white/50">
						{unit}
					</span>
				</div>
				<Button className={SAVE_BTN} disabled={!isDirty || saving} onClick={save}>
					{saving ? "Saving…" : "Save"}
				</Button>
			</div>
			{error
				? <p className="text-xs text-red-400">{error}</p>
				: <p className="text-xs text-white/50">Empty means we calculate from your restock history.</p>}
		</div>
	);
}
