"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { InventoryStore, LocationStore, supabase, useModalStore, type ForecastItem } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { StatusBadge } from "@/components/inventory/StatusBadge";
import { UnitsManager } from "@/components/inventory/UnitsManager";
import { AIGuessUnit } from "@/components/inventory/AIGuessUnit";
import { LowThresholdRow } from "@/components/inventory/LowThresholdRow";
import { Button } from "@/components/ui/button";
import { Input as ShadInput } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";
import { formatQuantity, formatHours } from "@/components/inventory/utils";
import { ArrowDown, ArrowUp, Minus, Package, RotateCcw, MapPin } from "lucide-react";

function formatRelativeTime(dateStr: string): string {
	const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
	if (mins < 1) return "just now";
	if (mins < 60) return `${mins}m ago`;
	const hrs = Math.floor(mins / 60);
	if (hrs < 24) return `${hrs}h ago`;
	return `${Math.floor(hrs / 24)}d ago`;
}

interface ComponentLink { componentName: string; gramsPerServing: number | null }

/** Outline buttons on light modal panels — theme `foreground` can be illegible on white. */
const INVENTORY_OUTLINE_BTN =
	"!border-neutral-300 !bg-white !text-neutral-900 hover:!bg-neutral-100 hover:!text-neutral-900 [&_svg]:!text-neutral-800";

/** Shadcn Input on white/cream cards — body `text-white` is overridden by modal panel, but keep explicit contrast. */
const INVENTORY_FIELD =
	"bg-white text-neutral-900 border-neutral-300 placeholder:text-neutral-500";
const INVENTORY_PRIMARY_BTN = "bg-neutral-900 text-white hover:bg-neutral-800";

export function IngredientModal({ ingredientId, name }: { ingredientId?: number; name?: string }) {
	const goBack = useModalStore((state) => state.goBack);
	const locations = LocationStore((s) => s.locations);
	const franchiseId = LocationStore((s) => s.franchiseId);
	const forecast = InventoryStore((s) => s.forecast);
	const forecastLoading = InventoryStore((s) => s.loading);
	const transactions = InventoryStore((s) => s.transactions);

	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const realLocations = useMemo(() => locations.filter((l) => l.location_id !== 0), [locations]);
	const [locationId, setLocationId] = useState<number | null>(
		() => selectedLocation?.location_id ?? realLocations[0]?.location_id ?? null,
	);
	const [locationIngredientId, setLocationIngredientId] = useState<number | null>(null);
	const [componentLinks, setComponentLinks] = useState<ComponentLink[]>([]);

	useEffect(() => {
		if (selectedLocation && locationId !== selectedLocation.location_id) {
			setLocationId(selectedLocation.location_id);
		} else if (locationId === null && realLocations.length > 0) {
			setLocationId(realLocations[0]!.location_id);
		}
	}, [selectedLocation?.location_id, realLocations, locationId]);

	useEffect(() => {
		if (ingredientId == null || locationId == null) return;
		setLocationIngredientId(null);
		setComponentLinks([]);

		InventoryStore.getState().fetchStock(locationId);
		InventoryStore.getState().fetchForecast(locationId);

		(async () => {
			const { data: liRow, error: liErr } = await supabase
				.from("location_ingredients")
				.select("location_ingredient_id")
				.eq("location_id", locationId)
				.eq("ingredient_id", ingredientId)
				.maybeSingle();

			if (liErr) console.error("[IngredientModal] location_ingredient lookup error:", liErr);
			if (!liRow) {
				console.warn("[IngredientModal] No location_ingredient found for", { locationId, ingredientId });
				return;
			}
			const liId = liRow.location_ingredient_id;
			setLocationIngredientId(liId);

			InventoryStore.getState().fetchTransactions(locationId, {
				referenceType: "ingredient", referenceId: liId, limit: 50,
			});

			const { data: linkRows } = await supabase
				.from("component_ingredients")
				.select("grams_per_serving, components(name)")
				.eq("ingredient_id", ingredientId);
			if (linkRows) {
				setComponentLinks(linkRows.map((row: any) => ({
					componentName: row.components?.name ?? "Unknown",
					gramsPerServing: row.grams_per_serving,
				})));
			}
		})();
	}, [ingredientId, locationId]);

	const item = useMemo<ForecastItem | null>(() => {
		if (!locationIngredientId) return null;
		return forecast.find(
			(f) => f.referenceType === "ingredient" && f.referenceId === locationIngredientId
		) ?? null;
	}, [forecast, locationIngredientId]);

	const description = item
		? `${formatQuantity(item.currentStock, item.displayUnit, item.gramsPerUnit)} · ${formatHours(item.hoursUntilEmpty)}`
		: locationId && locationIngredientId && forecastLoading
			? "Loading stock data…"
			: locationId
				? "Select location details below."
				: "Select a location to view stock.";

	const locationSelect = (
		<Select
			value={locationId != null ? String(locationId) : String(realLocations[0]?.location_id ?? "")}
			onValueChange={(v) => setLocationId(parseInt(v, 10))}
		>
			<SelectTrigger className="h-9 w-full sm:max-w-md">
				<div className="flex items-center gap-2 flex-1 min-w-0">
					<MapPin className="h-4 w-4 text-gray-500 flex-shrink-0" aria-hidden />
					<span className="text-sm truncate text-neutral-900">
						{realLocations.find((l) => l.location_id === locationId)?.name ??
							realLocations[0]?.name ??
							"Location"}
					</span>
				</div>
			</SelectTrigger>
			<SelectContent>
				{realLocations.map((loc) => (
					<SelectItem key={loc.location_id} value={String(loc.location_id)}>
						{loc.name}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);

	const handleDelete = useCallback(async () => {
		if (!locationIngredientId || !locationId) return;
		const confirmed = window.confirm(
			`Delete "${name ?? "this ingredient"}" from this location? This removes its stock, units, and history. This cannot be undone.`,
		);
		if (!confirmed) return;
		const result = await InventoryStore.getState().deleteLocationItem({
			kind: "ingredient",
			id: locationIngredientId,
			locationId,
		});
		if (!result.ok) {
			window.alert(`Could not delete: ${result.error ?? "unknown error"}`);
			return;
		}
		goBack();
	}, [locationIngredientId, locationId, name, goBack]);

	return (
		<ModalBase
			title={name ?? "Ingredient"}
			description={description}
			saveLabel="Close"
			onSave={goBack}
			onDelete={locationIngredientId ? handleDelete : undefined}
			variant="light"
		>
			<div className="flex flex-col gap-6 overflow-y-auto no-scrollbar flex-1">
				{realLocations.length > 1 ? (
					locationSelect
				) : realLocations.length === 1 ? (
					<div className="flex items-center gap-2 text-sm text-neutral-800">
						<MapPin className="h-4 w-4 text-neutral-600 shrink-0" aria-hidden />
						{realLocations[0]?.name}
					</div>
				) : null}

				{!locationId ? (
					<div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50/50 p-4">
						<p className="text-sm text-neutral-800">No locations available.</p>
					</div>
				) : !locationIngredientId ? (
					<div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50/50 p-4">
						<p className="text-sm text-neutral-800">
							This ingredient is not set up at this location yet. Add it from “Add ingredient” or create the location ingredient row.
						</p>
					</div>
				) : forecastLoading && !item ? (
					<div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50/50 p-4">
						<p className="text-sm text-neutral-800">Loading stock…</p>
					</div>
				) : !item ? (
					<div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50/50 p-4">
						<p className="text-sm text-neutral-800">
							No forecast data for this ingredient at this location yet. Try again in a moment.
						</p>
					</div>
				) : (
					<>
						<div className="flex items-center gap-3 flex-wrap">
							<StatusBadge status={item.status} />
							{item.gramsPerUnit != null && item.gramsPerUnit > 0 && item.displayUnit !== "g" && (
								<span className="text-sm text-neutral-700">1 {item.displayUnit} = {item.gramsPerUnit}g</span>
							)}
						</div>

						<ComponentLinksList links={componentLinks} />

						<CorrectionForm item={item} locationId={locationId} franchiseId={franchiseId ?? 0} />

						{item.gramsPerUnit != null && (
							<>
								<UnitsManager
									target={{ kind: "ingredient", parentId: item.referenceId }}
									locationId={locationId}
									itemName={item.name}
								/>
								<LowThresholdRow
									locationId={locationId}
									referenceType="ingredient"
									referenceId={item.referenceId}
									displayUnit={item.displayUnit}
									gramsPerUnit={item.gramsPerUnit}
								/>
							</>
						)}

						<TransactionList
							transactions={transactions}
							hasConversion={item.gramsPerUnit != null && item.gramsPerUnit > 0 && item.displayUnit !== "g"}
							gramsPerUnit={item.gramsPerUnit}
						/>
					</>
				)}
			</div>
		</ModalBase>
	);
}

function ComponentLinksList({ links }: { links: ComponentLink[] }) {
	if (links.length === 0) return null;
	return (
		<div className="flex flex-col gap-2">
			<p className="text-neutral-800 font-medium">Used by components</p>
			<div className="rounded-lg border border-neutral-200 divide-y divide-neutral-200 bg-white">
				{links.map((link, i) => (
					<div key={i} className="flex items-center justify-between px-3 py-2">
						<span className="text-sm text-neutral-900">{link.componentName}</span>
						<span className="text-xs text-neutral-600 tabular-nums">
							{link.gramsPerServing != null ? `${link.gramsPerServing}g / serving` : "—"}
						</span>
					</div>
				))}
			</div>
		</div>
	);
}

function CorrectionForm({ item, locationId, franchiseId }: { item: ForecastItem; locationId: number; franchiseId: number }) {
	const [mode, setMode] = useState<"view" | "restock" | "correct">("view");
	const [amount, setAmount] = useState("");
	const [notes, setNotes] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [unitName, setUnitName] = useState("");
	const [unitGrams, setUnitGrams] = useState("");
	const [savingUnit, setSavingUnit] = useState(false);

	const gpu = item.gramsPerUnit;
	const hasConversion = gpu != null && gpu > 0 && item.displayUnit !== "g";
	const displayUnit = hasConversion ? item.displayUnit ?? "g" : "g";
	const toGrams = useCallback((v: number) => (hasConversion && gpu ? v * gpu : v), [hasConversion, gpu]);
	const needsUnitSetup = item.gramsPerUnit == null;

	useEffect(() => {
		setMode("view"); setAmount(""); setNotes(""); setError(null);
	}, [item.referenceId]);

	const handleSubmit = useCallback(async () => {
		const raw = parseFloat(amount);
		if (isNaN(raw) || raw < 0) { setError("Enter a valid number."); return; }
		setSubmitting(true); setError(null);
		const store = InventoryStore.getState();
		const inUnits = hasConversion ? raw : undefined;
		const result = mode === "correct"
			? await store.submitCorrection({
				locationId, franchiseId, referenceType: "ingredient",
				referenceId: item.referenceId, referenceName: item.name,
				newStockLevel: toGrams(raw), displayUnit: item.displayUnit ?? undefined, notes: notes || undefined,
				quantityUnits: inUnits,
			})
			: await store.submitTransaction({
				locationId, franchiseId, referenceType: "ingredient",
				referenceId: item.referenceId, referenceName: item.name,
				transactionType: "manual_restock", quantityChange: toGrams(raw),
				displayUnit: item.displayUnit ?? undefined, notes: notes || undefined,
				quantityUnits: inUnits,
			});
		setSubmitting(false);
		if (!result) { setError("Failed to save."); return; }
		await store.fetchForecast(locationId);
		store.fetchTransactions(locationId, { referenceType: "ingredient", referenceId: item.referenceId, limit: 50 });
		setAmount(""); setNotes(""); setMode("view");
	}, [item, amount, notes, mode, locationId, franchiseId, toGrams, hasConversion]);

	const handleUnitSetup = useCallback(async () => {
		if (!unitName.trim() || !unitGrams) return;
		setSavingUnit(true);
		const ok = await InventoryStore.getState().setupDisplayUnit({
			locationIngredientId: item.referenceId, unitName: unitName.trim(),
			gramsPerUnit: parseFloat(unitGrams), locationId,
		});
		setSavingUnit(false);
		if (ok) { setUnitName(""); setUnitGrams(""); }
	}, [item, unitName, unitGrams, locationId]);

	const reset = () => { setMode("view"); setAmount(""); setNotes(""); setError(null); };

	if (needsUnitSetup) {
		return (
			<div className="flex flex-col gap-3 rounded-lg border border-rose-200/80 bg-rose-50/60 p-4">
				<p className="text-sm font-medium text-neutral-900">Set up units for {item.name}</p>
				<p className="text-xs text-neutral-700">
					How does this ingredient arrive? We use grams internally so stock matches recipes and usage; the unit name is what you count in (case, head, etc.). An approximate weight is fine—use the supplier label, weigh once, or a typical amount.
				</p>
				<AIGuessUnit
					itemName={item.name}
					currentUnitName={unitName}
					currentGrams={unitGrams}
					onApply={(n, g) => {
						setUnitName(n);
						setUnitGrams(String(g));
					}}
				/>
				<ShadInput className={INVENTORY_FIELD} placeholder='Unit name (e.g. "bag", "case")' value={unitName} onChange={(e) => setUnitName(e.target.value)} />
				<ShadInput className={INVENTORY_FIELD} type="number" placeholder="Grams per unit" value={unitGrams} onChange={(e) => setUnitGrams(e.target.value)} min={1} step="any" />
				<Button className={`w-full ${INVENTORY_PRIMARY_BTN}`} disabled={!unitName.trim() || !unitGrams || savingUnit} onClick={handleUnitSetup}>
					{savingUnit ? "Saving..." : "Save unit"}
				</Button>
			</div>
		);
	}

	if (mode === "view") {
		return (
			<div className="flex gap-2">
				<Button variant="outline" size="sm" className={`flex-1 gap-1 ${INVENTORY_OUTLINE_BTN}`} onClick={() => setMode("restock")}>
					<ArrowUp className="h-3.5 w-3.5" /> Restock
				</Button>
				<Button variant="outline" size="sm" className={`flex-1 gap-1 ${INVENTORY_OUTLINE_BTN}`} onClick={() => setMode("correct")}>
					<RotateCcw className="h-3.5 w-3.5" /> Correct Stock
				</Button>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-3 bg-white">
			<p className="text-sm font-medium text-neutral-900">{mode === "restock" ? "Add stock" : "Set actual level"}</p>
			<ShadInput className={INVENTORY_FIELD} type="number" placeholder={mode === "restock" ? `Amount (${displayUnit})` : `Level (${displayUnit})`} value={amount} onChange={(e) => setAmount(e.target.value)} min={0} step="any" />
			<ShadInput className={INVENTORY_FIELD} placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
			{error && <p className="text-xs text-red-500">{error}</p>}
			<div className="flex gap-2">
				<Button variant="outline" size="sm" className={`flex-1 ${INVENTORY_OUTLINE_BTN}`} onClick={reset}>Cancel</Button>
				<Button size="sm" className={`flex-1 ${INVENTORY_PRIMARY_BTN}`} disabled={!amount || submitting} onClick={handleSubmit}>
					{submitting ? "Saving..." : "Save"}
				</Button>
			</div>
		</div>
	);
}

const TX_LABELS: Record<string, string> = {
	order_deduction: "Order", supplier_delivery: "Delivery", manual_restock: "Restock",
	manual_correction: "Correction", waste: "Waste", batch_prep: "Batch Prep",
};
const TX_ICONS: Record<string, typeof ArrowDown> = {
	order_deduction: ArrowDown, supplier_delivery: ArrowUp, manual_restock: ArrowUp,
	manual_correction: RotateCcw, waste: Minus, batch_prep: Package,
};

function TransactionList({ transactions, hasConversion, gramsPerUnit }: {
	transactions: any[]; hasConversion: boolean; gramsPerUnit: number | null;
}) {
	return (
		<div className="flex flex-col gap-1">
			<p className="text-neutral-800 font-medium mb-1">Recent Activity</p>
			{transactions.length === 0 ? (
				<p className="text-sm text-neutral-700 py-4 text-center">No transactions yet.</p>
			) : (
				transactions.map((tx) => {
					const Icon = TX_ICONS[tx.transaction_type] ?? Minus;
					const isPositive = tx.quantity_change > 0;
					const displayVal = hasConversion && gramsPerUnit ? tx.quantity_change / gramsPerUnit : tx.quantity_change;
					return (
						<div key={tx.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-neutral-100 transition-colors">
							<div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-200">
								<Icon className="h-3.5 w-3.5 text-neutral-700" />
							</div>
							<div className="flex-1 min-w-0">
								<p className="text-sm text-neutral-900 truncate">{TX_LABELS[tx.transaction_type] ?? tx.transaction_type}</p>
								{tx.notes && <p className="text-xs text-neutral-600 truncate">{tx.notes}</p>}
							</div>
							<div className="text-right shrink-0">
								<p className={`text-sm font-medium tabular-nums ${isPositive ? "text-emerald-600" : "text-red-600"}`}>
									{isPositive ? "+" : ""}{displayVal % 1 === 0 ? displayVal : displayVal.toFixed(1)}
								</p>
								<p className="text-xs text-neutral-600">{formatRelativeTime(tx.created_at)}</p>
							</div>
						</div>
					);
				})
			)}
		</div>
	);
}
