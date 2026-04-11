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
import { ComponentIngredientStore, useModalStore, InventoryStore, LocationStore, type ForecastItem } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { StatusBadge } from "@/components/inventory/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatQuantity, formatHours } from "@/components/inventory/utils";
import { Input as ShadInput } from "@/components/ui/input";

export function ComponentModal({ component }: { component?: Component }) {
	const goBack = useModalStore((state) => state.goBack);
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const addComponent = ComponentIngredientStore((state) => state.addComponent);
	const updateComponent = ComponentIngredientStore((state) => state.updateComponent);
	const deleteComponent = ComponentIngredientStore((state) => state.deleteComponent);

	const workingComponent = useModalStore(
		(state) => state.stack[state.stack.length - 1]?.workingData
	) as Component | undefined;

	const componentTypes = ComponentIngredientStore((state) => state.componentTypes);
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
			t.type_name.toLowerCase().includes(query.toLowerCase())
		);
	}, [componentTypes, query]);

	const isModified = useMemo(() => {
		if (!workingComponent) return false;
		if (isNew) return true;
		return JSON.stringify(workingComponent) !== JSON.stringify(component);
	}, [workingComponent, component, isNew]);

	const handleSave = () => {
		if (component && workingComponent) updateComponent(workingComponent);
		else if (workingComponent) addComponent(workingComponent);
		goBack();
	};

	const handleDelete = () => {
		if (workingComponent) deleteComponent(workingComponent.id);
		goBack();
	};

	if (!workingComponent) return null;

	return (
		<ModalBase
			title={isNew ? "New Component" : "Edit Component"}
			description="Configure the component details."
			saveLabel={isModified ? "Save and Exit" : "Exit"}
			onSave={handleSave}
			onDelete={handleDelete}
		>
			<div className="flex flex-col gap-6">
				<div className="grid gap-2">
					<label className="text-gray-600 font-medium">Name</label>
					<Input
						type="text"
						placeholder="e.g. Chicken"
						value={workingComponent.name}
						onChange={(e) => setWorkingData({ ...workingComponent, name: e.target.value })}
						className="w-full rounded-lg border border-gray-300 bg-white p-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
					/>
				</div>

				<div className="grid gap-2">
					<label className="text-gray-600 font-medium">Component Type</label>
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
							className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none data-[focus]:border-faintWhite transition-colors"
							aria-label="Component Type"
							displayValue={(id: number) =>
								componentTypes.find((t) => t.id === id)?.type_name ?? ""
							}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search component types..."
						/>
						<ComboboxButton className="group absolute inset-y-0 right-8">
							<ChevronDown />
						</ComboboxButton>
						<ComboboxOptions
							anchor="bottom start"
							className="w-[var(--input-width)] border-2 border-faintWhite bg-primaryBg shadow-xl rounded-xl max-h-60 z-[9999] [--anchor-gap:8px] text-white"
						>
							{filteredTypes.length === 0 && query !== "" ? (
								<div className="relative cursor-default select-none p-4 text-white/70">
									Nothing found.
								</div>
							) : (
								filteredTypes.map((type) => (
									<ComboboxOption
										key={type.id}
										value={type.id}
										className="cursor-default items-center rounded-xl p-4 select-none data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70"
									>
										{type.type_name}
									</ComboboxOption>
								))
							)}
						</ComboboxOptions>
					</Combobox>
				</div>

				{!isNew && <ComponentStockSection componentId={workingComponent.id} componentName={workingComponent.name} />}
			</div>
		</ModalBase>
	);
}

function ComponentStockSection({ componentId, componentName }: { componentId: number; componentName: string }) {
	const locations = LocationStore((s) => s.locations);
	const franchiseId = LocationStore((s) => s.franchiseId);
	const forecast = InventoryStore((s) => s.forecast);

	const realLocations = useMemo(() => locations.filter((l) => l.location_id !== 0), [locations]);
	const [locationId, setLocationId] = useState<number | null>(null);

	useEffect(() => {
		if (realLocations.length > 0 && !locationId) setLocationId(realLocations[0].location_id);
	}, [realLocations, locationId]);

	const [mode, setMode] = useState<"restock" | "correct" | null>(null);
	const [amount, setAmount] = useState("");
	const [notes, setNotes] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!locationId) return;
		InventoryStore.getState().fetchStock(locationId);
		InventoryStore.getState().fetchForecast(locationId);
	}, [locationId]);

	useEffect(() => {
		setMode(null); setAmount(""); setNotes(""); setError(null);
	}, [locationId]);

	const item = useMemo<ForecastItem | null>(
		() => forecast.find((f) => f.referenceType === "component" && f.referenceId === componentId) ?? null,
		[forecast, componentId],
	);

	if (!locationId || !item) {
		return (
			<div className="flex flex-col gap-3">
				{realLocations.length > 1 && (
					<div className="flex items-center gap-2">
						<MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
						<select className="rounded-lg border px-3 py-2 text-sm bg-white flex-1" value={locationId ?? ""} onChange={(e) => setLocationId(Number(e.target.value))}>
							{realLocations.map((loc) => (
								<option key={loc.location_id} value={loc.location_id}>{loc.name}</option>
							))}
						</select>
					</div>
				)}
				<div className="rounded-lg border border-dashed p-4">
					<p className="text-sm text-muted-foreground">
						{!locationId ? "No locations available." : "No stock data for this component at this location."}
					</p>
				</div>
			</div>
		);
	}

	const gpu = item.gramsPerUnit;
	const hasConversion = gpu != null && gpu > 0 && item.displayUnit !== "g";
	const displayUnit = hasConversion ? item.displayUnit ?? "g" : "g";
	const toGrams = (v: number) => (hasConversion && gpu ? v * gpu : v);

	const handleSubmit = async () => {
		const raw = parseFloat(amount);
		if (isNaN(raw) || raw < 0) { setError("Enter a valid number."); return; }
		setSubmitting(true);
		setError(null);
		const store = InventoryStore.getState();
		const result = mode === "correct"
			? await store.submitCorrection({
				locationId, franchiseId: franchiseId ?? 0,
				referenceType: "component", referenceId: componentId, referenceName: componentName,
				newStockLevel: toGrams(raw), displayUnit: item.displayUnit ?? undefined, notes: notes || undefined,
			})
			: await store.submitTransaction({
				locationId, franchiseId: franchiseId ?? 0,
				referenceType: "component", referenceId: componentId, referenceName: componentName,
				transactionType: "manual_restock", quantityChange: toGrams(raw),
				displayUnit: item.displayUnit ?? undefined, notes: notes || undefined,
			});
		setSubmitting(false);
		if (!result) { setError("Failed to save."); return; }
		await store.fetchForecast(locationId);
		setMode(null);
		setAmount("");
		setNotes("");
	};

	const reset = () => { setMode(null); setAmount(""); setNotes(""); setError(null); };
	const locationName = realLocations.find((l) => l.location_id === locationId)?.name;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex items-center justify-between">
				<label className="text-gray-600 font-medium">Stock ({locationName})</label>
				{realLocations.length > 1 && (
					<div className="flex items-center gap-1.5">
						<MapPin className="h-3.5 w-3.5 text-muted-foreground" />
						<select className="rounded border px-2 py-1 text-xs bg-white" value={locationId} onChange={(e) => setLocationId(Number(e.target.value))}>
							{realLocations.map((loc) => (
								<option key={loc.location_id} value={loc.location_id}>{loc.name}</option>
							))}
						</select>
					</div>
				)}
			</div>
			<div className="grid grid-cols-3 gap-3">
				<div className="rounded-lg border p-3">
					<p className="text-xs text-muted-foreground">Current</p>
					<p className="text-sm font-semibold tabular-nums mt-1">{formatQuantity(item.currentStock, item.displayUnit, item.gramsPerUnit)}</p>
				</div>
				<div className="rounded-lg border p-3">
					<p className="text-xs text-muted-foreground">Runout</p>
					<p className="text-sm font-semibold tabular-nums mt-1">{formatHours(item.hoursUntilEmpty)}</p>
				</div>
				<div className="rounded-lg border p-3 flex items-center justify-center">
					<StatusBadge status={item.status} />
				</div>
			</div>

			{!mode ? (
				<div className="flex gap-2">
					<Button variant="outline" size="sm" className="flex-1 gap-1" onClick={() => setMode("restock")}>
						<ArrowUp className="h-3.5 w-3.5" /> Restock
					</Button>
					<Button variant="outline" size="sm" className="flex-1 gap-1" onClick={() => setMode("correct")}>
						<RotateCcw className="h-3.5 w-3.5" /> Correct
					</Button>
				</div>
			) : (
				<div className="flex flex-col gap-2 rounded-lg border p-3">
					<p className="text-sm font-medium">{mode === "restock" ? "Add stock" : "Set actual level"}</p>
					<ShadInput
						type="number"
						placeholder={mode === "restock" ? `Amount (${displayUnit})` : `Level (${displayUnit})`}
						value={amount} onChange={(e) => setAmount(e.target.value)} min={0} step="any"
					/>
					<ShadInput placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
					{error && <p className="text-xs text-red-500">{error}</p>}
					<div className="flex gap-2">
						<Button variant="outline" size="sm" className="flex-1" onClick={reset}>Cancel</Button>
						<Button size="sm" className="flex-1" disabled={!amount || submitting} onClick={handleSubmit}>
							{submitting ? "Saving..." : "Save"}
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}
