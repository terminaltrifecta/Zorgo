"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@headlessui/react";
import { Loader2, PlusIcon, Trash2 } from "lucide-react";
import { API_BASE_URL, supabase } from "@zorgo";
import { getAuthHeaders } from "@zorgo/universal/utils/misc";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";
import { Input as ShadInput } from "@/components/ui/input";

type RecipeRow = { ingredientId: number; name: string; gramsPerServing: number };
type IngredientChoice = { id: number; name: string };

const FIELD =
	"rounded-xl bg-lighterBg border-2 border-transparent text-white placeholder:text-white/40 focus:border-faintWhite";
const ROW = "rounded-xl border border-faintWhite bg-lighterBg/60 p-3";
const PRIMARY_BTN = "bg-white text-primaryBg hover:opacity-90";

interface Props {
	componentId: number;
	componentName: string;
	franchiseId: number;
}

export function ComponentRecipeEditor({ componentId, componentName, franchiseId }: Props) {
	const [rows, setRows] = useState<RecipeRow[]>([]);
	const [originalRows, setOriginalRows] = useState<RecipeRow[]>([]);
	const [choices, setChoices] = useState<IngredientChoice[]>([]);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			setLoading(true);
			const [recipeRes, choicesRes] = await Promise.all([
				supabase
					.from("component_ingredients")
					.select("ingredient_id, grams_per_serving, ingredients(zorgo_ingredients(name))")
					.eq("component_id", componentId),
				supabase
					.from("ingredients")
					.select("id, zorgo_ingredients(name)")
					.eq("franchise_id", franchiseId)
					.order("id"),
			]);
			if (cancelled) return;

			const loadedRows: RecipeRow[] = (recipeRes.data ?? [])
				.map((row: any) => ({
					ingredientId: row.ingredient_id,
					name: row.ingredients?.zorgo_ingredients?.name ?? `Ingredient ${row.ingredient_id}`,
					gramsPerServing: Number(row.grams_per_serving) || 0,
				}))
				.sort((a, b) => a.name.localeCompare(b.name));

			const loadedChoices: IngredientChoice[] = (choicesRes.data ?? []).map((row: any) => ({
				id: row.id,
				name: row.zorgo_ingredients?.name ?? `Ingredient ${row.id}`,
			}));

			setRows(loadedRows);
			setOriginalRows(loadedRows);
			setChoices(loadedChoices);
			setLoading(false);
		})();
		return () => {
			cancelled = true;
		};
	}, [componentId, franchiseId]);

	const inRecipe = useMemo(() => new Set(rows.map((r) => r.ingredientId)), [rows]);
	const availableChoices = useMemo(
		() => choices.filter((c) => !inRecipe.has(c.id)),
		[choices, inRecipe],
	);

	const isModified = useMemo(() => {
		if (rows.length !== originalRows.length) return true;
		const map = new Map(originalRows.map((r) => [r.ingredientId, r.gramsPerServing]));
		return rows.some((r) => map.get(r.ingredientId) !== r.gramsPerServing);
	}, [rows, originalRows]);

	const handleAdd = (ingredientId: number) => {
		const c = choices.find((x) => x.id === ingredientId);
		if (!c) return;
		setRows((prev) =>
			[...prev, { ingredientId, name: c.name, gramsPerServing: 0 }].sort((a, b) =>
				a.name.localeCompare(b.name),
			),
		);
	};

	const handleRemove = (ingredientId: number) => {
		setRows((prev) => prev.filter((r) => r.ingredientId !== ingredientId));
	};

	const handleGramsChange = (ingredientId: number, value: string) => {
		const n = parseFloat(value);
		setRows((prev) =>
			prev.map((r) =>
				r.ingredientId === ingredientId
					? { ...r, gramsPerServing: Number.isFinite(n) ? n : 0 }
					: r,
			),
		);
	};

	const handleSave = async () => {
		if (rows.length === 0) {
			setError("Add at least one ingredient.");
			return;
		}
		setSaving(true);
		setError(null);
		try {
			const headers = await getAuthHeaders();
			const res = await fetch(`${API_BASE_URL}/inventory/component-ingredients`, {
				method: "POST",
				headers: { ...headers, "Content-Type": "application/json" },
				body: JSON.stringify({
					franchiseId,
					componentId,
					componentName,
					ingredients: rows.map((r) => ({
						ingredientId: r.ingredientId,
						name: r.name,
						gramsPerServing: r.gramsPerServing,
					})),
				}),
			});
			if (!res.ok) {
				const json = await res.json().catch(() => ({}));
				setError(json.error ?? "Save failed");
				return;
			}
			setOriginalRows(rows);
		} catch {
			setError("Save failed");
		} finally {
			setSaving(false);
		}
	};

	if (loading) {
		return <p className="text-sm text-white/60">Loading recipe…</p>;
	}

	return (
		<div className="grid gap-3">
			<div className="flex items-center justify-between gap-3">
				<p className="text-sm text-white/60">
					Link catalog ingredients and grams per serving for deductions.
				</p>
				{availableChoices.length > 0 ? (
					<Select value="" onValueChange={(v) => handleAdd(parseInt(v, 10))}>
						<SelectTrigger className="h-9 w-auto gap-1 text-sm border-faintWhite bg-lighterBg text-white">
							<PlusIcon className="h-4 w-4" />
							Add ingredient
						</SelectTrigger>
						<SelectContent className="bg-primaryBg border-faintWhite text-white">
							{availableChoices.map((c) => (
								<SelectItem key={c.id} value={String(c.id)}>
									{c.name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				) : (
					<p className="text-xs text-white/40">Link ingredients on the Ingredients page first.</p>
				)}
			</div>

			{rows.length === 0 ? (
				<p className="text-sm text-white/40">No ingredients linked yet.</p>
			) : (
				<div className="grid gap-2">
					{rows.map((row) => (
						<div key={row.ingredientId} className={`flex items-center gap-3 ${ROW}`}>
							<span className="flex-1 text-sm font-medium text-white truncate">
								{row.name}
							</span>
							<div className="flex items-center gap-2 shrink-0">
								<ShadInput
									type="number"
									min="0"
									step="1"
									value={row.gramsPerServing || ""}
									onChange={(e) => handleGramsChange(row.ingredientId, e.target.value)}
									className={`h-9 w-24 text-center ${FIELD}`}
									placeholder="g"
								/>
								<span className="text-xs text-white/50">g/serving</span>
							</div>
							<Button
								onClick={() => handleRemove(row.ingredientId)}
								className="rounded-md p-2 text-white/40 hover:text-red-400 hover:bg-red-950/40"
							>
								<Trash2 className="h-4 w-4" />
							</Button>
						</div>
					))}
				</div>
			)}

			{error && <p className="text-sm text-red-400">{error}</p>}

			{isModified && (
				<Button
					onClick={handleSave}
					disabled={saving}
					className={`self-start rounded-xl px-4 py-2 text-sm disabled:opacity-50 ${PRIMARY_BTN}`}
				>
					{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save recipe"}
				</Button>
			)}
		</div>
	);
}
