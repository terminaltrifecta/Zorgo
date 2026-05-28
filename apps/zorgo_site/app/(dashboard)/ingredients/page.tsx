"use client";

import { useEffect, useMemo, useState } from "react";
import { LocationStore, InventoryStore, supabase } from "@zorgo";
import { openIngredientModal, openAddIngredientModal } from "@/components/ModalMounter";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { StockCard } from "@/components/inventory/StockCard";

interface FranchiseIngredient {
	id: number;
	name: string;
	zorgo_ingredient_id: number;
}

export default function IngredientsPage() {
	const franchiseId = LocationStore((s) => s.franchiseId);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const forecast = InventoryStore((s) => s.forecast);
	const analytics = InventoryStore((s) => s.analytics);
	const ingredientListVersion = InventoryStore((s) => s.ingredientListVersion);

	const [ingredients, setIngredients] = useState<FranchiseIngredient[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!franchiseId || !selectedLocation?.location_id) {
			setIngredients([]);
			setLoading(false);
			return;
		}
		(async () => {
			setLoading(true);
			const { data: liRows } = await supabase
				.from("location_ingredients")
				.select("ingredient_id")
				.eq("location_id", selectedLocation.location_id);
			const trackedIds = new Set((liRows ?? []).map((r: any) => r.ingredient_id));

			const { data } = await supabase
				.from("ingredients")
				.select("id, zorgo_ingredient_id, zorgo_ingredients(name)")
				.eq("franchise_id", franchiseId)
				.order("id", { ascending: true });

			if (data) {
				setIngredients(
					data
						.filter((row: any) => trackedIds.has(row.id))
						.map((row: any) => ({
							id: row.id,
							name: row.zorgo_ingredients?.name ?? `Ingredient ${row.id}`,
							zorgo_ingredient_id: row.zorgo_ingredient_id,
						})),
				);
			}
			setLoading(false);
		})();
	}, [franchiseId, selectedLocation?.location_id, ingredientListVersion]);

	useEffect(() => {
		if (!selectedLocation) return;
		InventoryStore.getState().fetchForecast(selectedLocation.location_id);
		InventoryStore.getState().fetchAnalytics(selectedLocation.location_id);
	}, [selectedLocation?.location_id]);

	const ingredientForecasts = useMemo(
		() => forecast.filter((f) => f.referenceType === "ingredient"),
		[forecast],
	);
	const forecastByName = useMemo(
		() => new Map(ingredientForecasts.map((f) => [f.name, f])),
		[ingredientForecasts],
	);
	const lowConfidenceByRef = useMemo(() => {
		const set = new Set<number>();
		for (const c of analytics?.confidence ?? []) {
			if (c.referenceType !== "ingredient") continue;
			if (c.score != null && c.score < 0.5 && c.correctionCount >= 3) {
				set.add(c.referenceId);
			}
		}
		return set;
	}, [analytics]);

	if (loading) return <div className="p-8">Loading...</div>;

	return (
		<div className="mx-auto w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl font-black">Manage Ingredients</div>
				<Button
					onClick={() => openAddIngredientModal()}
					className="bg-zirple-200 text-white p-3 rounded-md hover:shadow-md hover:bg-zirple-300 transition"
				>
					<div className="text-lg">Add Ingredient</div>
					<Plus strokeWidth={3} />
				</Button>
			</div>

			{ingredients.length === 0 ? (
				<div className="py-12 text-center text-muted-foreground">
					{selectedLocation
						? `No ingredients tracked at ${selectedLocation.name} yet. Click "Add Ingredient" to get started.`
						: "Select a location to manage ingredients."}
				</div>
			) : (
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
					{ingredients.map((ing) => {
						const f = forecastByName.get(ing.name);
						return (
							<StockCard
								key={ing.id}
								name={ing.name}
								forecast={f}
								lowConfidence={f ? lowConfidenceByRef.has(f.referenceId) : false}
								onOpen={() => openIngredientModal(ing.id, ing.name)}
							/>
						);
					})}
				</div>
			)}
		</div>
	);
}
