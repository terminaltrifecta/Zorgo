"use client";

import { useState } from "react";
import { Button } from "@headlessui/react";
import { LocationStore, InventoryStore } from "@zorgo";
import type { ForecastItem } from "@zorgo";
import { Plus } from "lucide-react";
import { formatQuantity, formatRunoutSubtext } from "./utils";

interface Props {
	name: string;
	forecast?: ForecastItem;
	onOpen: () => void;
	notSetupHint?: string;
	lowConfidence?: boolean;
	freshPrep?: boolean;
}

const cardClassName =
	"flex w-full flex-col gap-2 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 transition-[border-color,transform] hover:border-faintWhite hover:-translate-y-[2px] text-left text-white";

function subtextClassName(forecast: ForecastItem, noUsageData: boolean): string {
	if (noUsageData) return "text-sm text-white/50";
	switch (forecast.status) {
		case "red":
			return "text-sm text-red-400";
		case "yellow":
			return "text-sm text-amber-400";
		case "green":
			return "text-sm text-emerald-400";
	}
}

export function StockCard({
	name,
	forecast,
	onOpen,
	notSetupHint = "Not stocked at this location",
	lowConfidence,
	freshPrep,
}: Props) {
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

	const showRestock = Boolean(forecast && gpu);

	if (freshPrep) {
		return (
			<div className="relative">
				<Button
					onClick={onOpen}
					className={`${cardClassName} min-h-[148px] items-center justify-center text-center`}
				>
					<span
						className="absolute top-4 right-4 inline-flex items-center rounded-full bg-emerald-500/20 text-emerald-300 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide"
						title="Made-to-order: capacity is bounded by the underlying ingredients"
					>
						Fresh
					</span>
					<div className="text-lg sm:text-xl capitalize px-6 break-words">{name}</div>
				</Button>
			</div>
		);
	}

	return (
		<div className="relative">
			<Button
				onClick={onOpen}
				className={`${cardClassName} min-h-[148px]${showRestock ? " pb-10" : ""}`}
			>
				<div className="flex items-start justify-between gap-2">
					<div className="text-lg sm:text-xl capitalize text-ellipsis line-clamp-2 lg:line-clamp-1 min-w-0">
						{name}
					</div>
					{/* Per-item low-confidence dot — disabled; page subtitle explains estimates instead.
					{forecast && lowConfidence && (
						<span
							className="mt-2 h-2 w-2 rounded-full bg-amber-500 shrink-0"
							title="Estimates are still learning — recent corrections will improve accuracy"
							aria-label="Low confidence"
						/>
					)}
					*/}
				</div>

				{forecast ? (
					<div className="flex flex-col gap-0.5">
						<div className="text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight leading-tight">
							{formatQuantity(stock, unit, gpu)}
						</div>
						<div
							className={subtextClassName(
								forecast,
								forecast.hoursUntilEmpty == null,
							)}
						>
							{formatRunoutSubtext(forecast.hoursUntilEmpty)}
						</div>
					</div>
				) : (
					<div className="text-sm text-white/50">{notSetupHint}</div>
				)}
			</Button>

			{showRestock && (
				<>
					<button
						type="button"
						onClick={restockOne}
						onMouseDown={(e) => e.stopPropagation()}
						disabled={busy}
						className="absolute bottom-4 right-4 sm:bottom-5 sm:right-5 z-10 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 disabled:opacity-50 transition"
					>
						<Plus className="h-3.5 w-3.5" />
						Restock 1 {unit ?? "unit"}
					</button>
					{error && (
						<p className="pointer-events-none absolute bottom-4 left-5 sm:bottom-5 z-10 max-w-[55%] text-[10px] text-red-400">
							{error}
						</p>
					)}
				</>
			)}
		</div>
	);
}
