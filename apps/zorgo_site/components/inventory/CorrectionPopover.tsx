"use client";

import { useState, useCallback } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InventoryStore, type ForecastItem } from "@zorgo";
import { RotateCcw, ArrowUp, Package } from "lucide-react";

interface CorrectionPopoverProps {
	item: ForecastItem;
	locationId: number;
	franchiseId: number;
	children: React.ReactNode;
}

type CorrectionMode = "restock" | "correct" | "out";

export function CorrectionPopover({ item, locationId, franchiseId, children }: CorrectionPopoverProps) {
	const [open, setOpen] = useState(false);
	const [mode, setMode] = useState<CorrectionMode | null>(null);
	const [amount, setAmount] = useState("");
	const [notes, setNotes] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const gpu = item.gramsPerUnit;
	const hasConversion = gpu != null && gpu > 0 && item.displayUnit !== "g";
	const displayUnit = hasConversion ? item.displayUnit ?? "g" : "g";

	const toGrams = useCallback((displayValue: number) => {
		if (hasConversion && gpu) return displayValue * gpu;
		return displayValue;
	}, [hasConversion, gpu]);

	const reset = () => {
		setMode(null);
		setAmount("");
		setNotes("");
		setError(null);
	};

	const handleSubmit = async () => {
		if (mode === "out") {
			setSubmitting(true);
			setError(null);
			const result = await InventoryStore.getState().submitCorrection({
				locationId, franchiseId,
				referenceType: item.referenceType,
				referenceId: item.referenceId,
				referenceName: item.name,
				newStockLevel: 0,
				displayUnit: item.displayUnit ?? undefined,
				notes: "Marked as out of stock",
			});
			setSubmitting(false);
			if (!result) { setError("Failed to save."); return; }
			await InventoryStore.getState().fetchForecast(locationId);
			setOpen(false);
			reset();
			return;
		}

		const rawInput = parseFloat(amount);
		if (isNaN(rawInput) || rawInput < 0) { setError("Enter a valid number."); return; }
		setSubmitting(true);
		setError(null);

		const store = InventoryStore.getState();
		let result;
		if (mode === "correct") {
			result = await store.submitCorrection({
				locationId, franchiseId,
				referenceType: item.referenceType,
				referenceId: item.referenceId,
				referenceName: item.name,
				newStockLevel: toGrams(rawInput),
				displayUnit: item.displayUnit ?? undefined,
				notes: notes || undefined,
			});
		} else {
			result = await store.submitTransaction({
				locationId, franchiseId,
				referenceType: item.referenceType,
				referenceId: item.referenceId,
				referenceName: item.name,
				transactionType: "manual_restock",
				quantityChange: toGrams(rawInput),
				displayUnit: item.displayUnit ?? undefined,
				notes: notes || undefined,
			});
		}

		setSubmitting(false);
		if (!result) { setError("Failed to save."); return; }
		await store.fetchForecast(locationId);
		setOpen(false);
		reset();
	};

	return (
		<Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
			<PopoverTrigger asChild onClick={(e) => e.stopPropagation()}>
				{children}
			</PopoverTrigger>
			<PopoverContent className="w-72" onClick={(e) => e.stopPropagation()}>
				{!mode ? (
					<div className="flex flex-col gap-2">
						<p className="text-sm font-medium mb-1">Update Stock</p>
						<Button variant="outline" className="justify-start gap-2" onClick={() => setMode("restock")}>
							<ArrowUp className="h-4 w-4" /> Restock
						</Button>
						<Button variant="outline" className="justify-start gap-2" onClick={() => setMode("correct")}>
							<RotateCcw className="h-4 w-4" /> Correct Count
						</Button>
						<Button variant="outline" className="justify-start gap-2 text-red-600 hover:text-red-700" onClick={() => setMode("out")}>
							<Package className="h-4 w-4" /> Mark as Out
						</Button>
					</div>
				) : mode === "out" ? (
					<div className="flex flex-col gap-3">
						<p className="text-sm font-medium">Mark {item.name} as out?</p>
						<p className="text-xs text-muted-foreground">This sets stock to 0.</p>
						{error && <p className="text-xs text-red-500">{error}</p>}
						<div className="flex gap-2">
							<Button variant="outline" className="flex-1" onClick={reset}>Cancel</Button>
							<Button variant="destructive" className="flex-1" disabled={submitting} onClick={handleSubmit}>
								{submitting ? "Saving..." : "Confirm"}
							</Button>
						</div>
					</div>
				) : (
					<div className="flex flex-col gap-3">
						<p className="text-sm font-medium">
							{mode === "restock" ? "Add stock" : "Set actual level"}
						</p>
						<Input
							type="number"
							placeholder={mode === "restock" ? `Amount (${displayUnit})` : `Actual level (${displayUnit})`}
							value={amount}
							onChange={(e) => setAmount(e.target.value)}
							min={0}
							step="any"
						/>
						<Input
							placeholder="Notes (optional)"
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
						/>
						{error && <p className="text-xs text-red-500">{error}</p>}
						<div className="flex gap-2">
							<Button variant="outline" className="flex-1" onClick={reset}>Cancel</Button>
							<Button className="flex-1" disabled={!amount || submitting} onClick={handleSubmit}>
								{submitting ? "Saving..." : "Save"}
							</Button>
						</div>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}
