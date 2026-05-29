"use client";

import { useState } from "react";
import { LocationStore, InventoryStore } from "@zorgo";
import type { ForecastItem } from "@zorgo";
import { Plus } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { formatHours, formatQuantity } from "./utils";

interface Props {
	name: string;
	forecast?: ForecastItem;
	onOpen: () => void;
	notSetupHint?: string;
	lowConfidence?: boolean;
	freshPrep?: boolean;
}

export function StockCard({ name, forecast, onOpen, notSetupHint = "Not stocked at this location", lowConfidence, freshPrep }: Props) {
	const [busy, setBusy] = useState(false);
	const selected = LocationStore((s) => s.selectedLocation);
	const submit = InventoryStore((s) => s.submitTransaction);

	const stock = forecast?.currentStock ?? 0;
	const unit = forecast?.displayUnit ?? null;
	const gpu = forecast?.gramsPerUnit ?? null;

	const [error, setError] = useState<string | null>(null);

	const restockOne = async (e: React.MouseEvent) => {
		e.stopPropagation();
		if (!selected || !forecast || !gpu) return;
		setBusy(true);
		setError(null);
		try {
			const result = await submit({
				locationId: selected.location_id,
				franchiseId: selected.franchise_id,
				referenceType: forecast.referenceType,
				referenceId: forecast.referenceId,
				referenceName: forecast.name,
				transactionType: "manual_restock",
				quantityChange: gpu,
				displayUnit: unit ?? undefined,
				quantityUnits: 1,
			});
			if (!result) {
				setError("Restock failed");
				return;
			}
			await InventoryStore.getState().fetchForecast(selected.location_id);
		} finally {
			setBusy(false);
		}
	};

	const handleKey = (e: React.KeyboardEvent) => {
		if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); }
	};

	const cardBase =
		"group relative bg-white border border-neutral-200 rounded-xl p-3 hover:shadow-md transition shadow-sm text-neutral-900 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 min-h-[136px]";

	if (freshPrep) {
		return (
			<div
				role="button"
				tabIndex={0}
				onClick={onOpen}
				onKeyDown={handleKey}
				className={`${cardBase} flex items-center justify-center text-center`}
			>
				<span
					className="absolute top-2.5 right-2.5 inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide"
					title="Made-to-order: capacity is bounded by the underlying ingredients"
				>
					Fresh
				</span>
				<div className="font-bold text-sm capitalize text-neutral-900 px-6 break-words">
					{name}
				</div>
			</div>
		);
	}

	return (
		<div
			role="button"
			tabIndex={0}
			onClick={onOpen}
			onKeyDown={handleKey}
			className={`${cardBase} text-left flex flex-col gap-2`}
		>
			<div className="flex items-start justify-between gap-2">
				<div className="font-bold text-sm capitalize truncate text-neutral-900">{name}</div>
				<div className="flex items-center gap-1.5 shrink-0">
					{forecast && lowConfidence && (
						<span
							className="h-2 w-2 rounded-full bg-amber-500 shrink-0"
							title="Estimates are still learning — recent corrections will improve accuracy"
							aria-label="Low confidence"
						/>
					)}
					{forecast && <StatusBadge status={forecast.status} />}
				</div>
			</div>

			{forecast ? (
				<div className="flex flex-col gap-0.5">
					<div className="text-xl font-black tabular-nums text-neutral-900 leading-tight">
						{formatQuantity(stock, unit, gpu)}
					</div>
					<div className="text-[11px] text-neutral-500">
						{forecast.hoursUntilEmpty != null
							? `${formatHours(forecast.hoursUntilEmpty)} left`
							: "No usage data yet"}
					</div>
				</div>
			) : (
				<div className="text-xs text-neutral-500">{notSetupHint}</div>
			)}

			{forecast && gpu && (
				<div className="mt-auto flex flex-col gap-1">
					<button
						type="button"
						onClick={restockOne}
						disabled={busy}
						className="inline-flex items-center justify-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2 py-1 text-[11px] font-medium text-neutral-900 hover:bg-neutral-100 disabled:opacity-50 transition"
					>
						<Plus className="h-3 w-3" />
						Restock 1 {unit ?? "unit"}
					</button>
					{error && <p className="text-[10px] text-red-600">{error}</p>}
				</div>
			)}
		</div>
	);
}
