"use client";

import { useMemo, useEffect, useState } from "react";
import { ArrowUp, RotateCcw, MapPin } from "lucide-react";
import { InventoryStore, LocationStore, supabase, type ForecastItem } from "@zorgo";
import { StatusBadge } from "@/components/inventory/StatusBadge";
import { UnitsManager } from "@/components/inventory/UnitsManager";
import { AIGuessUnit } from "@/components/inventory/AIGuessUnit";
import { LowThresholdRow } from "@/components/inventory/LowThresholdRow";
import { Button } from "@/components/ui/button";
import { formatQuantity, formatHours } from "@/components/inventory/utils";
import { Input as ShadInput } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";

const FIELD =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors";
const CARD = "rounded-lg border border-faintWhite bg-lighterBg/60 p-3";
const OUTLINE_BTN =
	"!border-faintWhite !bg-lighterBg !text-white hover:!bg-lighterBg/80 hover:!text-white [&_svg]:!text-white/80";
const PRIMARY_BTN = "bg-white text-primaryBg hover:opacity-90";
const SELECT_TRIGGER = "h-9 border-faintWhite bg-lighterBg text-white [&_span]:text-white";

export function ComponentStockSection({
	componentId,
	componentName,
	lockLocation = false,
}: {
	componentId: number;
	componentName: string;
	lockLocation?: boolean;
}) {
	const locations = LocationStore((s) => s.locations);
	const franchiseId = LocationStore((s) => s.franchiseId);
	const forecast = InventoryStore((s) => s.forecast);
	const forecastLoading = InventoryStore((s) => s.loading);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const realLocations = useMemo(() => locations.filter((l) => l.location_id !== 0), [locations]);

	const lockedLocationId =
		lockLocation && selectedLocation?.location_id && selectedLocation.location_id > 0
			? selectedLocation.location_id
			: null;

	const [locationId, setLocationId] = useState<number | null>(
		() => lockedLocationId ?? selectedLocation?.location_id ?? realLocations[0]?.location_id ?? null,
	);
	const [locationComponentId, setLocationComponentId] = useState<number | null>(null);

	useEffect(() => {
		if (lockedLocationId != null) {
			setLocationId(lockedLocationId);
			return;
		}
		if (selectedLocation && locationId !== selectedLocation.location_id) {
			setLocationId(selectedLocation.location_id);
			return;
		}
		const first = realLocations[0]?.location_id;
		if (first != null && !locationId) setLocationId(first);
	}, [lockedLocationId, selectedLocation?.location_id, realLocations, locationId]);

	useEffect(() => {
		if (locationId == null || componentId == null) {
			setLocationComponentId(null);
			return;
		}
		let cancelled = false;
		(async () => {
			const { data, error } = await supabase
				.from("location_components")
				.select("location_component_id")
				.eq("location_id", locationId)
				.eq("component_id", componentId)
				.limit(1)
				.maybeSingle();
			if (cancelled) return;
			if (error) {
				setLocationComponentId(null);
				return;
			}
			setLocationComponentId(data?.location_component_id ?? null);
		})();
		return () => {
			cancelled = true;
		};
	}, [locationId, componentId]);

	const [mode, setMode] = useState<"restock" | "correct" | null>(null);
	const [amount, setAmount] = useState("");
	const [notes, setNotes] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [unitName, setUnitName] = useState("");
	const [unitGrams, setUnitGrams] = useState("");
	const [savingUnit, setSavingUnit] = useState(false);

	useEffect(() => {
		if (!locationId) return;
		void InventoryStore.getState().fetchStock(locationId);
		void InventoryStore.getState().fetchForecast(locationId);
	}, [locationId]);

	useEffect(() => {
		setMode(null);
		setAmount("");
		setNotes("");
		setError(null);
	}, [locationId]);

	useEffect(() => {
		setUnitName("");
		setUnitGrams("");
	}, [locationId, locationComponentId]);

	const item = useMemo<ForecastItem | null>(
		() =>
			locationComponentId == null
				? null
				: (forecast.find(
						(f) =>
							f.referenceType === "component" &&
							f.referenceId === locationComponentId,
					) ?? null),
		[forecast, locationComponentId],
	);

	const locationName = realLocations.find((l) => l.location_id === locationId)?.name;
	const showLocationPicker = !lockLocation && realLocations.length > 1;

	const locationBlock = (
		<Select
			value={
				locationId != null
					? String(locationId)
					: String(realLocations[0]?.location_id ?? "")
			}
			onValueChange={(v) => setLocationId(parseInt(v, 10))}
		>
			<SelectTrigger className={`w-full sm:w-[min(100%,280px)] ${SELECT_TRIGGER}`}>
				<div className="flex items-center gap-2 flex-1 min-w-0">
					<MapPin className="h-4 w-4 text-white/50 flex-shrink-0" aria-hidden />
					<span className="text-sm truncate text-white">
						{realLocations.find((l) => l.location_id === locationId)?.name ??
							realLocations[0]?.name ??
							"Location"}
					</span>
				</div>
			</SelectTrigger>
			<SelectContent className="bg-primaryBg border-faintWhite text-white">
				{realLocations.map((loc) => (
					<SelectItem key={loc.location_id} value={String(loc.location_id)}>
						{loc.name}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);

	const locationHeader = showLocationPicker ? (
		locationBlock
	) : (
		<div className="flex items-center gap-2 text-sm text-white/70">
			<MapPin className="h-4 w-4 text-white/50 shrink-0" aria-hidden />
			{locationName}
		</div>
	);

	if (!locationId) {
		return (
			<div className="rounded-xl border border-dashed border-faintWhite bg-lighterBg/40 p-4">
				<p className="text-sm text-white/70">No locations available.</p>
			</div>
		);
	}

	if (locationComponentId == null) {
		return (
			<div className="flex flex-col gap-3">
				{locationHeader}
				<div className="rounded-xl border border-dashed border-faintWhite bg-lighterBg/40 p-4">
					<p className="text-sm text-white/70">
						This component is not tracked at this location yet. Use Track batch on the
						Batch Prep page to start tracking.
					</p>
				</div>
			</div>
		);
	}

	if (forecastLoading && !item) {
		return (
			<div className="flex flex-col gap-3">
				{locationHeader}
				<div className="rounded-xl border border-dashed border-faintWhite bg-lighterBg/40 p-4">
					<p className="text-sm text-white/70">Loading stock…</p>
				</div>
			</div>
		);
	}

	if (!item) {
		return (
			<div className="flex flex-col gap-3">
				{locationHeader}
				<div className="rounded-xl border border-dashed border-faintWhite bg-lighterBg/40 p-4">
					<p className="text-sm text-white/70">
						No forecast row for this component at this location yet. Try again in a
						moment.
					</p>
				</div>
			</div>
		);
	}

	const needsUnitSetup = item.gramsPerUnit == null;

	const handleComponentUnitSetup = async () => {
		if (!unitName.trim() || !unitGrams || locationComponentId == null) return;
		setSavingUnit(true);
		const ok = await InventoryStore.getState().setupDisplayUnit({
			locationComponentId,
			unitName: unitName.trim(),
			gramsPerUnit: parseFloat(unitGrams),
			locationId,
		});
		setSavingUnit(false);
		if (ok) {
			setUnitName("");
			setUnitGrams("");
		}
	};

	if (needsUnitSetup) {
		return (
			<div className="flex flex-col gap-3">
				{locationHeader}
				<div className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 p-4">
					<p className="text-sm font-medium text-white">
						Set how you count {componentName}
					</p>
					<p className="text-xs text-white/60">
						Stock is stored in grams for orders and math. Choose the unit your team
						uses (cambro, batch, pan, container, etc.) and roughly how many grams
						that is—approximate is fine.
					</p>
					<AIGuessUnit
						itemName={componentName}
						currentUnitName={unitName}
						currentGrams={unitGrams}
						onApply={(n, g) => {
							setUnitName(n);
							setUnitGrams(String(g));
						}}
					/>
					<ShadInput
						className={FIELD}
						placeholder='Unit (e.g. "cambro", "batch", "pan")'
						value={unitName}
						onChange={(e) => setUnitName(e.target.value)}
					/>
					<ShadInput
						className={FIELD}
						type="number"
						placeholder="Grams per unit (approximate)"
						value={unitGrams}
						onChange={(e) => setUnitGrams(e.target.value)}
						min={1}
						step="any"
					/>
					<Button
						className={`w-full ${PRIMARY_BTN}`}
						disabled={!unitName.trim() || !unitGrams || savingUnit}
						onClick={handleComponentUnitSetup}
					>
						{savingUnit ? "Saving..." : "Save unit"}
					</Button>
				</div>
			</div>
		);
	}

	const gpu = item.gramsPerUnit;
	const hasConversion = gpu != null && gpu > 0 && item.displayUnit !== "g";
	const displayUnit = hasConversion ? (item.displayUnit ?? "g") : "g";
	const toGrams = (v: number) => (hasConversion && gpu ? v * gpu : v);

	const handleSubmit = async () => {
		if (locationComponentId == null) return;
		const raw = parseFloat(amount);
		if (isNaN(raw) || raw < 0) {
			setError("Enter a valid number.");
			return;
		}
		setSubmitting(true);
		setError(null);
		const store = InventoryStore.getState();
		const inUnits = hasConversion ? raw : undefined;
		const result =
			mode === "correct"
				? await store.submitCorrection({
						locationId,
						franchiseId: franchiseId ?? 0,
						referenceType: "component",
						referenceId: locationComponentId,
						referenceName: componentName,
						newStockLevel: toGrams(raw),
						displayUnit: item.displayUnit ?? undefined,
						notes: notes || undefined,
						quantityUnits: inUnits,
					})
				: await store.submitTransaction({
						locationId,
						franchiseId: franchiseId ?? 0,
						referenceType: "component",
						referenceId: locationComponentId,
						referenceName: componentName,
						transactionType: "manual_restock",
						quantityChange: toGrams(raw),
						displayUnit: item.displayUnit ?? undefined,
						notes: notes || undefined,
						quantityUnits: inUnits,
					});
		setSubmitting(false);
		if (!result) {
			setError("Failed to save.");
			return;
		}
		await store.fetchForecast(locationId);
		setMode(null);
		setAmount("");
		setNotes("");
	};

	const reset = () => {
		setMode(null);
		setAmount("");
		setNotes("");
		setError(null);
	};

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
				<div className="flex flex-wrap items-center gap-2 min-w-0">
					<span className="text-white/60 font-medium">Stock</span>
					<StatusBadge status={item.status} />
				</div>
				{locationHeader}
			</div>
			<div className="grid grid-cols-2 gap-3">
				<div className={CARD}>
					<p className="text-xs text-white/50 font-medium">Current</p>
					<p className="text-sm font-semibold tabular-nums mt-1 text-white">
						{formatQuantity(item.currentStock, item.displayUnit, item.gramsPerUnit)}
					</p>
				</div>
				<div className={CARD}>
					<p className="text-xs text-white/50 font-medium">Runout</p>
					<p className="text-sm font-semibold tabular-nums mt-1 text-white">
						{formatHours(item.hoursUntilEmpty)}
					</p>
				</div>
			</div>
			{item.gramsPerUnit != null &&
				item.gramsPerUnit > 0 &&
				item.displayUnit &&
				item.displayUnit !== "g" && (
					<p className="text-xs text-white/50">
						1 {item.displayUnit} ≈ {item.gramsPerUnit}g
					</p>
				)}

			{!mode ? (
				<>
					<div className="flex gap-2">
						<Button
							variant="outline"
							size="sm"
							className={`flex-1 gap-1 ${OUTLINE_BTN}`}
							onClick={() => setMode("restock")}
						>
							<ArrowUp className="h-3.5 w-3.5" /> Restock
						</Button>
						<Button
							variant="outline"
							size="sm"
							className={`flex-1 gap-1 ${OUTLINE_BTN}`}
							onClick={() => setMode("correct")}
						>
							<RotateCcw className="h-3.5 w-3.5" /> Correct
						</Button>
					</div>
					<UnitsManager
						target={{ kind: "component", parentId: locationComponentId }}
						locationId={locationId}
						itemName={componentName}
					/>
					<LowThresholdRow
						locationId={locationId}
						referenceType="component"
						referenceId={locationComponentId}
						displayUnit={item.displayUnit}
						gramsPerUnit={item.gramsPerUnit}
					/>
				</>
			) : (
				<div className={`flex flex-col gap-2 ${CARD}`}>
					<p className="text-sm font-medium text-white">
						{mode === "restock" ? "Add stock" : "Set actual level"}
					</p>
					<ShadInput
						className={FIELD}
						type="number"
						placeholder={
							mode === "restock"
								? `Amount (${displayUnit})`
								: `Level (${displayUnit})`
						}
						value={amount}
						onChange={(e) => setAmount(e.target.value)}
						min={0}
						step="any"
					/>
					<ShadInput
						className={FIELD}
						placeholder="Notes (optional)"
						value={notes}
						onChange={(e) => setNotes(e.target.value)}
					/>
					{error && <p className="text-xs text-red-400">{error}</p>}
					<div className="flex gap-2">
						<Button
							variant="outline"
							size="sm"
							className={`flex-1 ${OUTLINE_BTN}`}
							onClick={reset}
						>
							Cancel
						</Button>
						<Button
							size="sm"
							className={`flex-1 ${PRIMARY_BTN}`}
							disabled={!amount || submitting}
							onClick={handleSubmit}
						>
							{submitting ? "Saving..." : "Save"}
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}
