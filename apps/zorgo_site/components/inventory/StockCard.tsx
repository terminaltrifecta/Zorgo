"use client";

import { useState } from "react";
import { LocationStore, InventoryStore } from "@zorgo";
import type { ForecastItem } from "@zorgo/universal/store/InventoryStore";
import { Plus } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { formatHours, formatQuantity } from "./utils";

interface Props {
	name: string;
	forecast?: ForecastItem;
	onOpen: () => void;
	notSetupHint?: string;
	lowConfidence?: boolean;
}

export function StockCard({ name, forecast, onOpen, notSetupHint = "Not stocked at this location", lowConfidence }: Props) {
	const [busy, setBusy] = useState(false);
	const selected = LocationStore((s) => s.selectedLocation);
	const submit = InventoryStore((s) => s.submitTransaction);

	const stock = forecast?.currentStock ?? 0;
	const unit = forecast?.displayUnit ?? null;
	const gpu = forecast?.gramsPerUnit ?? null;

	const restockOne = async (e: React.MouseEvent) => {
		e.stopPropagation();
		if (!selected || !forecast || !gpu) return;
		setBusy(true);
		try {
			await submit({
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
			await InventoryStore.getState().fetchForecast(selected.location_id);
		} finally {
			setBusy(false);
		}
	};

	const handleKey = (e: React.KeyboardEvent) => {
		if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); }
	};

	return (
		<div
			role="button"
			tabIndex={0}
			onClick={onOpen}
			onKeyDown={handleKey}
			className="group relative bg-white border border-neutral-200 rounded-xl p-4 text-left flex flex-col gap-3 hover:shadow-md transition shadow-sm text-neutral-900 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
		>
			<div className="flex items-start justify-between gap-2">
				<div className="font-bold text-base capitalize truncate text-neutral-900">{name}</div>
				<div className="flex items-center gap-1.5 shrink-0">
					{forecast && lowConfidence && (
						<span
							className="h-1.5 w-1.5 rounded-full bg-amber-500"
							title="Estimates are still learning — recent corrections will improve accuracy"
							aria-label="Low confidence"
						/>
					)}
					{forecast && <StatusBadge status={forecast.status} />}
				</div>
			</div>

			{forecast ? (
				<div className="flex flex-col gap-1">
					<div className="text-2xl font-black tabular-nums text-neutral-900">
						{formatQuantity(stock, unit, gpu)}
					</div>
					<div className="text-xs text-neutral-500">
						{forecast.hoursUntilEmpty != null
							? `${formatHours(forecast.hoursUntilEmpty)} left`
							: "No usage data yet"}
					</div>
				</div>
			) : (
				<div className="text-xs text-neutral-500">{notSetupHint}</div>
			)}

			{forecast && gpu && (
				<button
					type="button"
					onClick={restockOne}
					disabled={busy}
					className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 hover:bg-neutral-100 disabled:opacity-50 transition"
				>
					<Plus className="h-3.5 w-3.5" />
					Restock 1 {unit ?? "unit"}
				</button>
			)}
		</div>
	);
}
