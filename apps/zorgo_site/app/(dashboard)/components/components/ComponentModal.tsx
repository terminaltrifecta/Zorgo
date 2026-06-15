"use client";

import { useMemo, useEffect, useState } from "react";
import {
    Combobox,
    ComboboxButton,
    ComboboxInput,
    ComboboxOption,
    ComboboxOptions,
    Input,
} from "@headlessui/react";
import { ChevronDown, ArrowUp, RotateCcw, MapPin } from "lucide-react";
import type { Component } from "@zorgo";
import { useModalStore, InventoryStore, LocationStore, supabase, type ForecastItem } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { StatusBadge } from "@/components/inventory/StatusBadge";
import { UnitsManager } from "@/components/inventory/UnitsManager";
import { AIGuessUnit } from "@/components/inventory/AIGuessUnit";
import { LowThresholdRow } from "@/components/inventory/LowThresholdRow";
import { Button } from "@/components/ui/button";
import { formatQuantity, formatHours } from "@/components/inventory/utils";
import { ComponentRecipeEditor } from "@/components/inventory/ComponentRecipeEditor";
import { Input as ShadInput } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";

const FIELD =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors";
const COMBO_OPTIONS =
	"w-[var(--input-width)] border-2 border-faintWhite bg-primaryBg shadow-xl rounded-xl max-h-60 z-[9999] [--anchor-gap:8px] text-white";
const COMBO_OPTION =
	"cursor-default items-center rounded-xl px-4 py-3 select-none text-white data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70";
const LABEL = "text-white/60";
const PANEL = "rounded-xl border border-faintWhite bg-lighterBg/60 p-4";
const CARD = "rounded-lg border border-faintWhite bg-lighterBg/60 p-3";
const OUTLINE_BTN =
	"!border-faintWhite !bg-lighterBg !text-white hover:!bg-lighterBg/80 hover:!text-white [&_svg]:!text-white/80";
const PRIMARY_BTN = "bg-white text-primaryBg hover:opacity-90";
const SELECT_TRIGGER = "h-9 border-faintWhite bg-lighterBg text-white [&_span]:text-white";

export function ComponentModal({ component }: { component?: Component }) {
	const goBack = useModalStore((state) => state.goBack);
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const addComponent = InventoryStore((state) => state.addComponent);
	const updateComponent = InventoryStore((state) => state.updateComponent);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const franchiseId = LocationStore((s) => s.franchiseId);

    const workingComponent = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as Component | undefined;

	const componentTypes = InventoryStore((state) => state.componentTypes);
	const [query, setQuery] = useState("");
	const isNew = !component;

	// Initialize workingData when stack has no working data yet
	useEffect(() => {
		if (!workingComponent) {
			setWorkingData(component ?? { id: 0, name: "", component_type_id: 0 });
		}
	}, [component, setWorkingData, workingComponent]);

    const filteredTypes = useMemo(() => {
        if (!query) return componentTypes;
        return componentTypes.filter((t) =>
            t.type_name.toLowerCase().includes(query.toLowerCase()),
        );
    }, [componentTypes, query]);

    const isModified = useMemo(() => {
        if (!workingComponent) return false;
        if (isNew) return true;
        return JSON.stringify(workingComponent) !== JSON.stringify(component);
    }, [workingComponent, component, isNew]);

	const isValid = useMemo(() => {
		if (!workingComponent) return false;
		return (
			workingComponent.name.trim().length > 0 &&
			workingComponent.component_type_id > 0
		);
	}, [workingComponent]);

	const [saving, setSaving] = useState(false);

	const handleSave = async () => {
		if (!workingComponent) {
			goBack();
			return;
		}
		if (!isValid) return;
		setSaving(true);
		try {
			if (isNew) {
				const created = await addComponent(workingComponent);
				if (!created) {
					window.alert("Failed to create component.");
					return;
				}
			} else if (isModified) {
				const updated = await updateComponent(workingComponent);
				if (!updated) {
					window.alert("Failed to update component.");
					return;
				}
			}
			goBack();
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async () => {
		if (!workingComponent || isNew || !selectedLocation) return;

		const { data: liRow } = await supabase
			.from("location_components")
			.select("location_component_id")
			.eq("location_id", selectedLocation.location_id)
			.eq("component_id", workingComponent.id)
			.maybeSingle();

		if (!liRow) {
			window.alert("This component isn't tracked at the current location.");
			return;
		}

		const confirmed = window.confirm(
			`Stop tracking "${workingComponent.name}" at ${selectedLocation.name}? This removes its stock, units, and history at this location only. This cannot be undone.`,
		);
		if (!confirmed) return;

		const result = await InventoryStore.getState().deleteLocationItem({
			kind: "component",
			id: liRow.location_component_id,
			locationId: selectedLocation.location_id,
		});
		if (!result.ok) {
			window.alert(`Could not delete: ${result.error ?? "unknown error"}`);
			return;
		}
		goBack();
	};

    if (!workingComponent) return null;

	return (
		<ModalBase
			title={isNew ? "New Component" : "Edit Component"}
			description="Configure the component details."
			saveLabel={saving ? "Saving…" : isModified || isNew ? "Save" : "Close"}
			onSave={handleSave}
			saveDisabled={!isValid || saving}
			onDelete={!isNew && selectedLocation ? handleDelete : undefined}
		>
			<div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto no-scrollbar">
				<div className="grid gap-2">
					<div className={LABEL}>Name</div>
					<Input
						type="text"
						placeholder="e.g. Chicken"
						value={workingComponent.name}
						onChange={(e) => setWorkingData({ ...workingComponent, name: e.target.value })}
						className={FIELD}
					/>
				</div>

				<div className="grid gap-2">
					<div className={LABEL}>Component Type</div>
					<Combobox
						as="div"
						className="relative"
						value={workingComponent.component_type_id}
						onChange={(id: number | null) => {
							if (id) setWorkingData({ ...workingComponent, component_type_id: id });
						}}
						onClose={() => setQuery("")}
					>
						<ComboboxInput
							className={FIELD}
							aria-label="Component Type"
							displayValue={(id: number) =>
								componentTypes.find((t) => t.id === id)?.type_name ?? ""
							}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search component types..."
						/>
						<ComboboxButton className="group absolute inset-y-0 right-3 flex items-center text-white/60">
							<ChevronDown className="h-5 w-5" />
						</ComboboxButton>
						<ComboboxOptions anchor="bottom start" className={COMBO_OPTIONS}>
							{filteredTypes.length === 0 && query !== "" ? (
								<div className="relative cursor-default select-none p-4 text-white/50">
									Nothing found.
								</div>
							) : (
								filteredTypes.map((type) => (
									<ComboboxOption key={type.id} value={type.id} className={COMBO_OPTION}>
										{type.type_name}
									</ComboboxOption>
								))
							)}
						</ComboboxOptions>
					</Combobox>
				</div>

				<div className="grid gap-2">
					<div className={LABEL}>Measurement type</div>
					<div className="grid grid-cols-2 gap-2">
						{(["weight", "count"] as const).map((type) => (
							<button
								key={type}
								type="button"
								onClick={() => setWorkingData({ ...workingComponent, measurement_type: type })}
								className={[
									"rounded-xl border-2 py-3 text-sm font-medium capitalize transition-colors",
									workingComponent.measurement_type === type
										? "border-white bg-white text-primaryBg"
										: "border-faintWhite bg-lighterBg text-white/60 hover:text-white",
								].join(" ")}
							>
								{type}
							</button>
						))}
					</div>
				</div>

				{workingComponent.measurement_type === "count" && (
					<div className="grid gap-2">
						<div className={LABEL}>Display unit</div>
						<input
							type="text"
							placeholder='e.g. "pieces", "skewers", "portions"'
							value={workingComponent.display_unit ?? ""}
							onChange={(e) =>
								setWorkingData({ ...workingComponent, display_unit: e.target.value || undefined })
							}
							className={FIELD}
						/>
					</div>
				)}

				<div className={`flex items-center justify-between ${PANEL}`}>
					<div>
						<p className="font-medium text-white">Prep ahead</p>
						<p className="text-sm text-white/60">
							{workingComponent.prep_ahead !== false
								? "Batch prep — track stock on this component."
								: "Fresh prep — capacity comes from ingredients."}
						</p>
					</div>
					<button
						type="button"
						role="switch"
						aria-checked={workingComponent.prep_ahead !== false}
						onClick={() =>
							setWorkingData({
								...workingComponent,
								prep_ahead: workingComponent.prep_ahead === false,
							})
						}
						className={[
							"relative h-6 w-11 shrink-0 rounded-full transition-colors",
							workingComponent.prep_ahead !== false ? "bg-white" : "bg-white/20",
						].join(" ")}
					>
						<span
							className={[
								"absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-primaryBg transition-transform",
								workingComponent.prep_ahead !== false ? "translate-x-5" : "",
							].join(" ")}
						/>
					</button>
				</div>

				{!isNew && (
					<ComponentStockSection
						componentId={workingComponent.id}
						componentName={workingComponent.name}
						isFreshPrep={workingComponent.prep_ahead === false}
					/>
				)}

				{!isNew && franchiseId && (
					<div className="grid gap-2">
						<div className={LABEL}>Ingredient recipe</div>
						<ComponentRecipeEditor
							componentId={workingComponent.id}
							componentName={workingComponent.name}
							franchiseId={Number(franchiseId)}
						/>
					</div>
				)}
			</div>
		</ModalBase>
	);
}

function ComponentStockSection({
	componentId,
	componentName,
	isFreshPrep,
}: {
	componentId: number;
	componentName: string;
	isFreshPrep: boolean;
}) {
	const locations = LocationStore((s) => s.locations);
	const franchiseId = LocationStore((s) => s.franchiseId);
	const forecast = InventoryStore((s) => s.forecast);
	const forecastLoading = InventoryStore((s) => s.loading);

	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const realLocations = useMemo(() => locations.filter((l) => l.location_id !== 0), [locations]);
	const [locationId, setLocationId] = useState<number | null>(
		() => selectedLocation?.location_id ?? realLocations[0]?.location_id ?? null,
	);
	const [locationComponentId, setLocationComponentId] = useState<number | null>(null);

	useEffect(() => {
		if (selectedLocation && locationId !== selectedLocation.location_id) {
			setLocationId(selectedLocation.location_id);
			return;
		}
		const first = realLocations[0]?.location_id;
		if (first != null && !locationId) setLocationId(first);
	}, [selectedLocation?.location_id, realLocations, locationId]);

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
				const msg =
					typeof error === "object" && error !== null && "message" in error
						? String((error as { message: string }).message)
						: String(error);
				const code =
					typeof error === "object" && error !== null && "code" in error
						? String((error as { code?: string }).code ?? "")
						: "";
				if (msg || code) {
					console.warn("[ComponentModal] location_components lookup:", code, msg);
				}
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
		InventoryStore.getState().fetchStock(locationId);
		InventoryStore.getState().fetchForecast(locationId);
	}, [locationId]);

	useEffect(() => {
		setMode(null); setAmount(""); setNotes(""); setError(null);
	}, [locationId]);

	useEffect(() => {
		setUnitName("");
		setUnitGrams("");
	}, [locationId, locationComponentId]);

	const item = useMemo<ForecastItem | null>(
		() =>
			locationComponentId == null
				? null
				: forecast.find(
					(f) => f.referenceType === "component" && f.referenceId === locationComponentId,
				) ?? null,
		[forecast, locationComponentId],
	);

	const locationName = realLocations.find((l) => l.location_id === locationId)?.name;

	const locationBlock = (
		<Select
			value={locationId != null ? String(locationId) : String(realLocations[0]?.location_id ?? "")}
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

	if (!locationId) {
		return (
			<div className="flex flex-col gap-3">
				<div className={`rounded-xl border border-dashed border-faintWhite bg-lighterBg/40 p-4`}>
					<p className="text-sm text-white/70">No locations available.</p>
				</div>
			</div>
		);
	}

	if (isFreshPrep) {
		return (
			<div className="flex flex-col gap-3">
				<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
					<span className="text-white/60 font-medium">Stock</span>
					{realLocations.length > 1 ? locationBlock : (
						<span className="text-sm text-white/70">{locationName}</span>
					)}
				</div>
				<div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-4">
					<p className="text-sm font-medium text-emerald-200">Made fresh per order</p>
					<p className="text-xs text-emerald-200/70 mt-1">
						This component isn't batch-prepped, so it has no stock counter of its own.
						How many you can serve is bounded by the underlying ingredients — manage their
						stock on the Ingredients page and the forecast will follow automatically.
					</p>
				</div>
			</div>
		);
	}

	if (locationComponentId == null) {
		return (
			<div className="flex flex-col gap-3">
				{realLocations.length > 1 ? locationBlock : <div className="flex items-center gap-2 text-sm text-white/70"><MapPin className="h-4 w-4 text-white/50 shrink-0" />{realLocations.find((l) => l.location_id === locationId)?.name}</div>}
				<div className="rounded-xl border border-dashed border-faintWhite bg-lighterBg/40 p-4">
					<p className="text-sm text-white/70">
						This component is not set up at this location yet. Add it in franchise settings or ensure a location component row exists.
					</p>
				</div>
			</div>
		);
	}

	if (forecastLoading && !item) {
		return (
			<div className="flex flex-col gap-3">
				{realLocations.length > 1 ? locationBlock : <div className="flex items-center gap-2 text-sm text-white/70"><MapPin className="h-4 w-4 text-white/50 shrink-0" />{realLocations.find((l) => l.location_id === locationId)?.name}</div>}
				<div className="rounded-xl border border-dashed border-faintWhite bg-lighterBg/40 p-4">
					<p className="text-sm text-white/70">Loading stock…</p>
				</div>
			</div>
		);
	}

	if (!item) {
		return (
			<div className="flex flex-col gap-3">
				{realLocations.length > 1 ? locationBlock : <div className="flex items-center gap-2 text-sm text-white/70"><MapPin className="h-4 w-4 text-white/50 shrink-0" />{realLocations.find((l) => l.location_id === locationId)?.name}</div>}
				<div className="rounded-xl border border-dashed border-faintWhite bg-lighterBg/40 p-4">
					<p className="text-sm text-white/70">
						No forecast row for this component at this location yet. Try again in a moment.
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
				{realLocations.length > 1 ? locationBlock : (
					<div className="flex items-center gap-2 text-sm text-white/70">
						<MapPin className="h-4 w-4 text-white/50 shrink-0" aria-hidden />
						{locationName}
					</div>
				)}
				<div className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 p-4">
					<p className="text-sm font-medium text-white">Set how you count {componentName}</p>
					<p className="text-xs text-white/60">
						Stock is stored in grams for orders and math. Choose the unit your team uses (cambro, batch, pan, container, etc.) and roughly how many grams that is—approximate is fine.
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
					<ShadInput className={FIELD} placeholder='Unit (e.g. "cambro", "batch", "pan")' value={unitName} onChange={(e) => setUnitName(e.target.value)} />
					<ShadInput className={FIELD} type="number" placeholder="Grams per unit (approximate)" value={unitGrams} onChange={(e) => setUnitGrams(e.target.value)} min={1} step="any" />
					<Button className={`w-full ${PRIMARY_BTN}`} disabled={!unitName.trim() || !unitGrams || savingUnit} onClick={handleComponentUnitSetup}>
						{savingUnit ? "Saving..." : "Save unit"}
					</Button>
				</div>
			</div>
		);
	}

	const gpu = item.gramsPerUnit;
	const hasConversion = gpu != null && gpu > 0 && item.displayUnit !== "g";
	const displayUnit = hasConversion ? item.displayUnit ?? "g" : "g";
	const toGrams = (v: number) => (hasConversion && gpu ? v * gpu : v);

	const handleSubmit = async () => {
		if (locationComponentId == null) return;
		const raw = parseFloat(amount);
		if (isNaN(raw) || raw < 0) { setError("Enter a valid number."); return; }
		setSubmitting(true);
		setError(null);
		const store = InventoryStore.getState();
		const inUnits = hasConversion ? raw : undefined;
		const result = mode === "correct"
			? await store.submitCorrection({
				locationId, franchiseId: franchiseId ?? 0,
				referenceType: "component", referenceId: locationComponentId, referenceName: componentName,
				newStockLevel: toGrams(raw), displayUnit: item.displayUnit ?? undefined, notes: notes || undefined,
				quantityUnits: inUnits,
			})
			: await store.submitTransaction({
				locationId, franchiseId: franchiseId ?? 0,
				referenceType: "component", referenceId: locationComponentId, referenceName: componentName,
				transactionType: "manual_restock", quantityChange: toGrams(raw),
				displayUnit: item.displayUnit ?? undefined, notes: notes || undefined,
				quantityUnits: inUnits,
			});
		setSubmitting(false);
		if (!result) { setError("Failed to save."); return; }
		await store.fetchForecast(locationId);
		setMode(null);
		setAmount("");
		setNotes("");
	};

	const reset = () => { setMode(null); setAmount(""); setNotes(""); setError(null); };

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
				<div className="flex flex-wrap items-center gap-2 min-w-0">
					<span className="text-white/60 font-medium">Stock</span>
					<StatusBadge status={item.status} />
				</div>
				{realLocations.length > 1 ? locationBlock : (
					<span className="text-sm text-white/70">{locationName}</span>
				)}
			</div>
			<div className="grid grid-cols-2 gap-3">
				<div className={CARD}>
					<p className="text-xs text-white/50 font-medium">Current</p>
					<p className="text-sm font-semibold tabular-nums mt-1 text-white">{formatQuantity(item.currentStock, item.displayUnit, item.gramsPerUnit)}</p>
				</div>
				<div className={CARD}>
					<p className="text-xs text-white/50 font-medium">Runout</p>
					<p className="text-sm font-semibold tabular-nums mt-1 text-white">{formatHours(item.hoursUntilEmpty)}</p>
				</div>
			</div>
			{item.gramsPerUnit != null && item.gramsPerUnit > 0 && item.displayUnit && item.displayUnit !== "g" && (
				<p className="text-xs text-white/50">
					1 {item.displayUnit} ≈ {item.gramsPerUnit}g
				</p>
			)}

			{!mode ? (
				<>
					<div className="flex gap-2">
						<Button variant="outline" size="sm" className={`flex-1 gap-1 ${OUTLINE_BTN}`} onClick={() => setMode("restock")}>
							<ArrowUp className="h-3.5 w-3.5" /> Restock
						</Button>
						<Button variant="outline" size="sm" className={`flex-1 gap-1 ${OUTLINE_BTN}`} onClick={() => setMode("correct")}>
							<RotateCcw className="h-3.5 w-3.5" /> Correct
						</Button>
					</div>
					{locationComponentId != null && (
						<>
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
					)}
				</>
			) : (
				<div className={`flex flex-col gap-2 ${CARD}`}>
					<p className="text-sm font-medium text-white">{mode === "restock" ? "Add stock" : "Set actual level"}</p>
					<ShadInput className={FIELD} type="number" placeholder={mode === "restock" ? `Amount (${displayUnit})` : `Level (${displayUnit})`} value={amount} onChange={(e) => setAmount(e.target.value)} min={0} step="any" />
					<ShadInput className={FIELD} placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
					{error && <p className="text-xs text-red-400">{error}</p>}
					<div className="flex gap-2">
						<Button variant="outline" size="sm" className={`flex-1 ${OUTLINE_BTN}`} onClick={reset}>Cancel</Button>
						<Button size="sm" className={`flex-1 ${PRIMARY_BTN}`} disabled={!amount || submitting} onClick={handleSubmit}>
							{submitting ? "Saving..." : "Save"}
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}
