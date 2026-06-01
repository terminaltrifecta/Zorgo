"use client";

import { useCallback, useEffect, useState } from "react";
import { InventoryStore, listUnits } from "@zorgo";
import type { UnitOption } from "@zorgo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Plus, Sparkles, Trash2 } from "lucide-react";
import { AIGuessUnit } from "./AIGuessUnit";

interface Props {
	target: { kind: "ingredient" | "component"; parentId: number };
	locationId: number;
	itemName?: string;
}

const FIELD =
	"rounded-xl bg-lighterBg border-2 border-transparent text-white placeholder:text-white/40 focus:border-faintWhite";
const OUTLINE_BTN =
	"!border-faintWhite !bg-lighterBg !text-white hover:!bg-lighterBg/80 hover:!text-white h-7 px-2 text-xs";
const PRIMARY_BTN = "bg-white text-primaryBg hover:opacity-90";

export function UnitsManager({ target, locationId, itemName }: Props) {
	const [units, setUnits] = useState<UnitOption[]>([]);
	const [loading, setLoading] = useState(true);
	const [adding, setAdding] = useState(false);
	const [name, setName] = useState("");
	const [grams, setGrams] = useState("");
	const [busyId, setBusyId] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);

	const refresh = useCallback(async () => {
		const res = await listUnits(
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
		<div className="flex flex-col gap-2 rounded-xl border border-faintWhite bg-lighterBg/60 p-3">
			<div className="flex items-center justify-between">
				<p className="text-sm font-medium text-white">Units</p>
				{!adding && (
					<Button size="sm" variant="outline" className={`gap-1 ${OUTLINE_BTN}`} onClick={() => setAdding(true)}>
						<Plus className="h-3 w-3" /> Add
					</Button>
				)}
			</div>

			{units.length === 0 && !adding ? (
				<p className="text-xs text-white/50">No units yet.</p>
			) : (
				<div className="flex flex-col divide-y divide-faintWhite">
					{units.map((u) => (
						<div key={u.id} className="flex items-center justify-between py-1.5 gap-2">
							<div className="flex items-center gap-2 min-w-0">
								<span className="text-sm text-white truncate">{u.name}</span>
								<span className="text-xs text-white/50 tabular-nums">{u.grams_per_unit}g</span>
								{u.source === "ai_suggested" && (
									<span className="inline-flex items-center gap-0.5 text-[10px] text-violet-300 bg-violet-950/50 border border-violet-500/30 rounded px-1 py-0.5">
										<Sparkles className="h-2.5 w-2.5" /> AI
									</span>
								)}
							</div>
							<div className="flex items-center gap-1">
								{u.is_default ? (
									<span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded px-1.5 py-0.5">
										<Check className="h-3 w-3" /> default
									</span>
								) : (
									<>
										<Button
											size="sm"
											variant="ghost"
											className="h-7 px-2 text-xs text-white/70 hover:text-white hover:bg-lighterBg"
											disabled={busyId === u.id}
											onClick={() => handleSetDefault(u.id)}
										>
											Set default
										</Button>
										<button
											type="button"
											className="text-white/40 hover:text-red-400 disabled:opacity-50 p-1"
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
				<div className="flex flex-col gap-2 pt-2 border-t border-faintWhite">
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
						<Button size="sm" className={`flex-1 ${PRIMARY_BTN}`} onClick={handleAdd}>Save</Button>
						<Button size="sm" variant="outline" className={`flex-1 ${OUTLINE_BTN}`} onClick={resetAdd}>Cancel</Button>
					</div>
				</div>
			)}

			{error && <p className="text-xs text-red-400">{error}</p>}
		</div>
	);
}
