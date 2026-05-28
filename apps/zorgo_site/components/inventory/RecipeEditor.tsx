"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@headlessui/react";
import { Loader2, Trash2 } from "lucide-react";
import { fetchItemRecipe, saveItemRecipe } from "@zorgo";
import type { ItemRecipeRow, RecipeComponentChoice } from "@zorgo/universal/interfaces";
import { AIGuessServings } from "./AIGuessServings";
import { ServingsHelpInfo } from "./ServingsHelpInfo";

interface Props {
	itemId: number | undefined;
	itemName: string;
	franchiseId: number | undefined;
}

const FIELD =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent p-3 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors";

export function RecipeEditor({ itemId, itemName, franchiseId }: Props) {
	const [rows, setRows] = useState<ItemRecipeRow[]>([]);
	const [originalRows, setOriginalRows] = useState<ItemRecipeRow[]>([]);
	const [choices, setChoices] = useState<RecipeComponentChoice[]>([]);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [saved, setSaved] = useState(false);
	const [addingId, setAddingId] = useState<number | null>(null);

	useEffect(() => {
		if (!itemId || !franchiseId) {
			setRows([]);
			setOriginalRows([]);
			setLoading(false);
			return;
		}
		let cancelled = false;
		(async () => {
			setLoading(true);
			const { rows: loadedRows, choices: loadedChoices } =
				await fetchItemRecipe({ itemId, franchiseId });
			if (cancelled) return;
			setRows(loadedRows);
			setOriginalRows(loadedRows);
			setChoices(loadedChoices);
			setLoading(false);
		})();
		return () => {
			cancelled = true;
		};
	}, [itemId, franchiseId]);

	const inRecipe = useMemo(() => new Set(rows.map((r) => r.componentId)), [rows]);
	const availableChoices = useMemo(
		() => choices.filter((c) => !inRecipe.has(c.id)),
		[choices, inRecipe],
	);

	const isModified = useMemo(() => {
		if (rows.length !== originalRows.length) return true;
		const map = new Map(originalRows.map((r) => [r.componentId, r.servingsPerItem]));
		return rows.some((r) => map.get(r.componentId) !== r.servingsPerItem);
	}, [rows, originalRows]);

	const handleAdd = (componentId: number) => {
		const c = choices.find((x) => x.id === componentId);
		if (!c) return;
		setRows((prev) =>
			[...prev, { componentId, componentName: c.name, servingsPerItem: 1 }].sort(
				(a, b) => a.componentName.localeCompare(b.componentName),
			),
		);
		setAddingId(null);
		setSaved(false);
	};

	const handleRemove = (componentId: number) => {
		setRows((prev) => prev.filter((r) => r.componentId !== componentId));
		setSaved(false);
	};

	const handleServingsChange = (componentId: number, value: string) => {
		const n = parseFloat(value);
		setRows((prev) =>
			prev.map((r) =>
				r.componentId === componentId
					? { ...r, servingsPerItem: Number.isFinite(n) ? n : 0 }
					: r,
			),
		);
		setSaved(false);
	};

	const handleSave = async () => {
		if (!itemId) return;
		const invalid = rows.find((r) => !(r.servingsPerItem > 0));
		if (invalid) {
			setError(`${invalid.componentName} needs a positive amount.`);
			return;
		}
		setSaving(true);
		setError(null);
		const result = await saveItemRecipe({
			itemId,
			rows: rows.map((r) => ({
				componentId: r.componentId,
				servingsPerItem: r.servingsPerItem,
			})),
		});
		setSaving(false);
		if (!result.ok) {
			setError(result.error ?? "Save failed");
			return;
		}
		setOriginalRows(rows);
		setSaved(true);
		setTimeout(() => setSaved(false), 2000);
	};

	if (!itemId) {
		return (
			<div className="rounded-xl bg-lighterBg/50 p-4 text-sm text-white/60">
				Save the variant first, then you can edit its recipe.
			</div>
		);
	}

	return (
		<div className="grid gap-4">
			<div className="grid gap-2">
				<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
					<h2 className="font-bold text-xl">Inventory recipe</h2>
					<ServingsHelpInfo variant="dark" iconOnly />
				</div>
				<p className="text-sm text-white/60">
					How much of each prep component one {itemName || "item"} uses. Enter your
					portion count per component below — start at{" "}
					<strong className="font-semibold text-white/80">1</strong> if unsure.
				</p>
			</div>

			{loading ? (
				<div className="flex items-center gap-2 text-sm text-white/60">
					<Loader2 className="h-4 w-4 animate-spin" /> Loading recipe…
				</div>
			) : (
				<>
					{rows.length === 0 ? (
						<p className="text-sm text-white/60">
							No components linked yet. Add a component below — orders won&apos;t deduct
							inventory until this recipe is saved and the component is tracked at your
							location.
						</p>
					) : (
						<div className="grid gap-2">
							{rows.map((r) => (
								<div
									key={r.componentId}
									className="flex items-start gap-2 rounded-xl bg-lighterBg border border-faintWhite/40 p-3"
								>
									<div className="flex-1 min-w-0 pt-1">
										<p className="text-sm font-medium text-white truncate">{r.componentName}</p>
										<p className="text-[11px] text-white/50">
											portions per {itemName || "item"}
										</p>
									</div>
									<input
										type="number"
										min={0}
										step="any"
										value={r.servingsPerItem}
										onChange={(e) => handleServingsChange(r.componentId, e.target.value)}
										aria-label={`${r.componentName} servings per item`}
										className="w-20 rounded-lg bg-darkerBg border border-faintWhite/40 p-2 text-white text-right tabular-nums text-sm outline-none focus:border-faintWhite"
									/>
									<AIGuessServings
										itemName={itemName}
										componentId={r.componentId}
										currentServings={r.servingsPerItem}
										onApply={(v) => handleServingsChange(r.componentId, String(v))}
									/>
									<button
										type="button"
										onClick={() => handleRemove(r.componentId)}
										className="text-white/40 hover:text-red-400 p-1 rounded transition-colors mt-1"
										aria-label={`Remove ${r.componentName}`}
									>
										<Trash2 className="h-4 w-4" />
									</button>
								</div>
							))}
						</div>
					)}

					{availableChoices.length > 0 && (
						<div className="flex items-center gap-2">
							<select
								value={addingId ?? ""}
								onChange={(e) => {
									const id = Number(e.target.value);
									if (id) handleAdd(id);
								}}
								className={`${FIELD} text-sm`}
							>
								<option value="">+ Add component…</option>
								{availableChoices.map((c) => (
									<option key={c.id} value={c.id} className="bg-primaryBg">
										{c.name}
										{c.prep_ahead === false ? " · fresh-prep" : ""}
									</option>
								))}
							</select>
						</div>
					)}

					<div className="flex items-center gap-3 flex-wrap">
						<Button
							onClick={handleSave}
							disabled={saving || !isModified}
							className="rounded-xl bg-white text-primaryBg px-4 py-2 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-faintWhite hover:text-primaryBg transition-colors flex items-center gap-2"
						>
							{saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
							{saving ? "Saving…" : "Save recipe"}
						</Button>
						{saved && <span className="text-xs text-emerald-400">Saved.</span>}
						{error && <span className="text-xs text-red-400">{error}</span>}
					</div>
				</>
			)}
		</div>
	);
}
