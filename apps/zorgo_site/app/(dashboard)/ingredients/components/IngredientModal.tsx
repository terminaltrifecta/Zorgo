"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { InventoryStore, LocationStore, supabase, useModalStore, type ForecastItem } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { StatusBadge } from "@/components/inventory/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input as ShadInput } from "@/components/ui/input";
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

export function IngredientModal({ ingredientId, name }: { ingredientId?: number; name?: string }) {
	const goBack = useModalStore((state) => state.goBack);
	const locations = LocationStore((s) => s.locations);
	const franchiseId = LocationStore((s) => s.franchiseId);
	const forecast = InventoryStore((s) => s.forecast);
	const transactions = InventoryStore((s) => s.transactions);

	const realLocations = useMemo(() => locations.filter((l) => l.location_id !== 0), [locations]);
	const [locationId, setLocationId] = useState<number | null>(() => {
		const real = locations.filter((l) => l.location_id !== 0);
		return real.length > 0 ? real[0].location_id : null;
	});
	const [locationIngredientId, setLocationIngredientId] = useState<number | null>(null);
	const [componentLinks, setComponentLinks] = useState<ComponentLink[]>([]);

	useEffect(() => {
		if (realLocations.length > 0 && locationId === null) {
			setLocationId(realLocations[0].location_id);
		}
	}, [realLocations, locationId]);

	useEffect(() => {
		if (!ingredientId || !locationId) return;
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

			const { data } = await supabase
				.from("component_ingredients")
				.select("grams_per_serving, components(name)")
				.eq("location_ingredient_id", liId);
			if (data) {
				setComponentLinks(data.map((row: any) => ({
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
		: locationId
			? "Loading stock data..."
			: "Select a location to view stock.";

	return (
		<ModalBase title={name ?? "Ingredient"} description={description} saveLabel="Done" onSave={goBack}>
			<div className="flex flex-col gap-6 overflow-y-auto no-scrollbar flex-1">
				{/* Location picker */}
				{realLocations.length > 1 && (
					<div className="flex items-center gap-2">
						<MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
						<select
							className="rounded-lg border px-3 py-2 text-sm bg-white flex-1"
							value={locationId ?? ""}
							onChange={(e) => setLocationId(Number(e.target.value))}
						>
							{realLocations.map((loc) => (
								<option key={loc.location_id} value={loc.location_id}>{loc.name}</option>
							))}
						</select>
					</div>
				)}

				{!locationId ? (
					<p className="text-gray-500">No locations available.</p>
				) : !item ? (
					<p className="text-gray-500">No stock data for this ingredient at this location.</p>
				) : (
					<>
						<div className="flex items-center gap-3">
							<StatusBadge status={item.status} />
							{item.gramsPerUnit != null && item.gramsPerUnit > 0 && item.displayUnit !== "g" && (
								<span className="text-sm text-gray-500">1 {item.displayUnit} = {item.gramsPerUnit}g</span>
							)}
						</div>

						<ComponentLinksList links={componentLinks} />

						<CorrectionForm item={item} locationId={locationId} franchiseId={franchiseId ?? 0} />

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
			<p className="text-gray-600 font-medium">Used by components</p>
			<div className="rounded-lg border divide-y">
				{links.map((link, i) => (
					<div key={i} className="flex items-center justify-between px-3 py-2">
						<span className="text-sm">{link.componentName}</span>
						<span className="text-xs text-muted-foreground tabular-nums">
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
		const result = mode === "correct"
			? await store.submitCorrection({
				locationId, franchiseId, referenceType: "ingredient",
				referenceId: item.referenceId, referenceName: item.name,
				newStockLevel: toGrams(raw), displayUnit: item.displayUnit ?? undefined, notes: notes || undefined,
			})
			: await store.submitTransaction({
				locationId, franchiseId, referenceType: "ingredient",
				referenceId: item.referenceId, referenceName: item.name,
				transactionType: "manual_restock", quantityChange: toGrams(raw),
				displayUnit: item.displayUnit ?? undefined, notes: notes || undefined,
			});
		setSubmitting(false);
		if (!result) { setError("Failed to save."); return; }
		await store.fetchForecast(locationId);
		store.fetchTransactions(locationId, { referenceType: "ingredient", referenceId: item.referenceId, limit: 50 });
		setAmount(""); setNotes(""); setMode("view");
	}, [item, amount, notes, mode, locationId, franchiseId, toGrams]);

	const handleUnitSetup = useCallback(async () => {
		if (!unitName.trim() || !unitGrams) return;
		setSavingUnit(true);
		const ok = await InventoryStore.getState().setupUnit({
			locationIngredientId: item.referenceId, unitName: unitName.trim(),
			gramsPerUnit: parseFloat(unitGrams), locationId,
		});
		setSavingUnit(false);
		if (ok) { setUnitName(""); setUnitGrams(""); }
	}, [item, unitName, unitGrams, locationId]);

	const reset = () => { setMode("view"); setAmount(""); setNotes(""); setError(null); };

	if (needsUnitSetup) {
		return (
			<div className="flex flex-col gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
				<p className="text-sm font-medium text-gray-800">Set up units for {item.name}</p>
				<p className="text-xs text-gray-500">How does this ingredient arrive? Tell us the unit and weight so you can track stock in familiar terms.</p>
				<ShadInput placeholder='Unit name (e.g. "bag", "case")' value={unitName} onChange={(e) => setUnitName(e.target.value)} />
				<ShadInput type="number" placeholder="Grams per unit" value={unitGrams} onChange={(e) => setUnitGrams(e.target.value)} min={1} step="any" />
				<Button disabled={!unitName.trim() || !unitGrams || savingUnit} onClick={handleUnitSetup}>
					{savingUnit ? "Saving..." : "Save unit"}
				</Button>
			</div>
		);
	}

	if (mode === "view") {
		return (
			<div className="flex gap-2">
				<Button variant="outline" size="sm" className="flex-1 gap-1 text-gray-700" onClick={() => setMode("restock")}>
					<ArrowUp className="h-3.5 w-3.5" /> Restock
				</Button>
				<Button variant="outline" size="sm" className="flex-1 gap-1 text-gray-700" onClick={() => setMode("correct")}>
					<RotateCcw className="h-3.5 w-3.5" /> Correct Stock
				</Button>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-2 rounded-lg border p-3">
			<p className="text-sm font-medium text-gray-800">{mode === "restock" ? "Add stock" : "Set actual level"}</p>
			<ShadInput type="number" placeholder={mode === "restock" ? `Amount (${displayUnit})` : `Level (${displayUnit})`} value={amount} onChange={(e) => setAmount(e.target.value)} min={0} step="any" />
			<ShadInput placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
			{error && <p className="text-xs text-red-500">{error}</p>}
			<div className="flex gap-2">
				<Button variant="outline" size="sm" className="flex-1" onClick={reset}>Cancel</Button>
				<Button size="sm" className="flex-1" disabled={!amount || submitting} onClick={handleSubmit}>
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
			<p className="text-gray-600 font-medium mb-1">Recent Activity</p>
			{transactions.length === 0 ? (
				<p className="text-sm text-muted-foreground py-4 text-center">No transactions yet.</p>
			) : (
				transactions.map((tx) => {
					const Icon = TX_ICONS[tx.transaction_type] ?? Minus;
					const isPositive = tx.quantity_change > 0;
					const displayVal = hasConversion && gramsPerUnit ? tx.quantity_change / gramsPerUnit : tx.quantity_change;
					return (
						<div key={tx.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50 transition-colors">
							<div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
								<Icon className="h-3.5 w-3.5 text-muted-foreground" />
							</div>
							<div className="flex-1 min-w-0">
								<p className="text-sm text-gray-800 truncate">{TX_LABELS[tx.transaction_type] ?? tx.transaction_type}</p>
								{tx.notes && <p className="text-xs text-muted-foreground truncate">{tx.notes}</p>}
							</div>
							<div className="text-right shrink-0">
								<p className={`text-sm font-medium tabular-nums ${isPositive ? "text-emerald-500" : "text-red-500"}`}>
									{isPositive ? "+" : ""}{displayVal % 1 === 0 ? displayVal : displayVal.toFixed(1)}
								</p>
								<p className="text-xs text-muted-foreground">{formatRelativeTime(tx.created_at)}</p>
							</div>
						</div>
					);
				})
			)}
		</div>
	);
}
