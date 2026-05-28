"use client";

import { useCallback, useEffect, useState } from "react";
import { InventoryStore } from "@zorgo";
import type { UnitOption } from "@zorgo/universal/store/InventoryStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Plus, Sparkles, Trash2 } from "lucide-react";
import { AIGuessUnit } from "./AIGuessUnit";

interface Props {
	target: { kind: "ingredient" | "component"; parentId: number };
	locationId: number;
	itemName?: string;
}

const FIELD = "bg-white text-neutral-900 border-neutral-300 placeholder:text-neutral-500";

export function UnitsManager({ target, locationId, itemName }: Props) {
	const [units, setUnits] = useState<UnitOption[]>([]);
	const [loading, setLoading] = useState(true);
	const [adding, setAdding] = useState(false);
	const [name, setName] = useState("");
	const [grams, setGrams] = useState("");
	const [busyId, setBusyId] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);

	const refresh = useCallback(async () => {
		const store = InventoryStore.getState();
		const res = await store.listUnits(
			target.kind === "ingredient"
				? { locationIngredientId: target.parentId }
				: { locationComponentId: target.parentId },
		);
		setUnits(res);
		setLoading(false);
	}, [target.kind, target.parentId]);

	useEffect(() => { refresh(); }, [refresh]);

	const targetParam = target.kind === "ingredient"
		? { locationIngredientId: target.parentId, locationId }
		: { locationComponentId: target.parentId, locationId };

	const resetAdd = () => {
		setAdding(false);
		setName("");
		setGrams("");
	};

	const handleAdd = async () => {
		const g = parseFloat(grams);
		if (!name.trim() || !g || g <= 0) return;
		setError(null);
		const created = await InventoryStore.getState().addUnit({
			...targetParam,
			unitName: name.trim(),
			gramsPerUnit: g,
		});
		if (!created) { setError("Could not save unit."); return; }
		resetAdd();
		refresh();
	};

	const handleSetDefault = async (unitId: number) => {
		setBusyId(unitId); setError(null);
		const ok = await InventoryStore.getState().setDefaultUnit({ ...targetParam, unitId });
		setBusyId(null);
		if (!ok) setError("Could not set default.");
		else refresh();
	};

	const handleDelete = async (unitId: number) => {
		setBusyId(unitId); setError(null);
		const r = await InventoryStore.getState().deleteUnit({ ...targetParam, unitId });
		setBusyId(null);
		if (!r.ok) setError(r.error ?? "Could not delete.");
		else refresh();
	};

	if (loading) return null;

	return (
		<div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3">
			<div className="flex items-center justify-between">
				<p className="text-sm font-medium text-neutral-900">Units</p>
				{!adding && (
					<Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1" onClick={() => setAdding(true)}>
						<Plus className="h-3 w-3" /> Add
					</Button>
				)}
			</div>

			{units.length === 0 && !adding ? (
				<p className="text-xs text-neutral-600">No units yet.</p>
			) : (
				<div className="flex flex-col divide-y divide-neutral-100">
					{units.map((u) => (
						<div key={u.id} className="flex items-center justify-between py-1.5 gap-2">
							<div className="flex items-center gap-2 min-w-0">
								<span className="text-sm text-neutral-900 truncate">{u.name}</span>
								<span className="text-xs text-neutral-500 tabular-nums">{u.grams_per_unit}g</span>
								{u.source === "ai_suggested" && (
									<span className="inline-flex items-center gap-0.5 text-[10px] text-violet-700 bg-violet-100 rounded px-1 py-0.5">
										<Sparkles className="h-2.5 w-2.5" /> AI
									</span>
								)}
							</div>
							<div className="flex items-center gap-1">
								{u.is_default ? (
									<span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-100 rounded px-1.5 py-0.5">
										<Check className="h-3 w-3" /> default
									</span>
								) : (
									<>
										<Button size="sm" variant="ghost" className="h-7 px-2 text-xs"
											disabled={busyId === u.id}
											onClick={() => handleSetDefault(u.id)}>
											Set default
										</Button>
										<button
											type="button"
											className="text-neutral-400 hover:text-red-600 disabled:opacity-50 p-1"
											disabled={busyId === u.id}
											onClick={() => handleDelete(u.id)}
											aria-label="Delete unit"
										>
											<Trash2 className="h-3.5 w-3.5" />
										</button>
									</>
								)}
							</div>
						</div>
					))}
				</div>
			)}

			{adding && (
				<div className="flex flex-col gap-2 pt-2 border-t border-neutral-100">
					{itemName && (
						<AIGuessUnit
							itemName={itemName}
							currentUnitName={name}
							currentGrams={grams}
							onApply={(unitName, gramsPerUnit) => {
								setName(unitName);
								setGrams(String(gramsPerUnit));
							}}
						/>
					)}

					<Input className={FIELD} placeholder='Unit name (e.g. "case", "head")' value={name} onChange={(e) => setName(e.target.value)} />
					<Input className={FIELD} type="number" min={1} step="any" placeholder="Grams per unit" value={grams} onChange={(e) => setGrams(e.target.value)} />
					<div className="flex gap-2">
						<Button size="sm" className="flex-1 bg-neutral-900 text-white hover:bg-neutral-800" onClick={handleAdd}>Save</Button>
						<Button size="sm" variant="outline" className="flex-1" onClick={resetAdd}>Cancel</Button>
					</div>
				</div>
			)}

			{error && <p className="text-xs text-red-600">{error}</p>}
		</div>
	);
}
