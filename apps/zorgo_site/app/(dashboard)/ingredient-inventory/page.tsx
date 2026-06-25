"use client";

import { useEffect, useMemo, useState } from "react";
import { LocationStore, InventoryStore, fetchLocationIngredients } from "@zorgo";
import type { FranchiseIngredient } from "@zorgo/universal/interfaces";
import { openIngredientModal, openAddIngredientModal } from "@/components/ModalMounter";
import { Plus } from "lucide-react";
import { StockCard } from "@/components/inventory/StockCard";

function isValidLocation(
	location: { location_id: number; name?: string } | null | undefined,
): location is { location_id: number; name: string } {
	return location != null && location.location_id > 0;
}

export default function IngredientInventoryPage() {
	const franchiseId = LocationStore((s) => s.franchiseId);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const forecast = InventoryStore((s) => s.forecast);
	const analytics = InventoryStore((s) => s.analytics);
	const ingredientListVersion = InventoryStore((s) => s.ingredientListVersion);

	const [ingredients, setIngredients] = useState<FranchiseIngredient[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!franchiseId || !isValidLocation(selectedLocation)) {
			setIngredients([]);
			setLoading(false);
			return;
		}
		let cancelled = false;
		(async () => {
			setLoading(true);
			const rows = await fetchLocationIngredients({
				franchiseId,
				locationId: selectedLocation.location_id,
			});
			if (!cancelled) {
				setIngredients(rows);
				setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [franchiseId, selectedLocation?.location_id, ingredientListVersion]);

	useEffect(() => {
		if (!isValidLocation(selectedLocation)) return;
		void InventoryStore.getState().fetchForecast(selectedLocation.location_id);
		void InventoryStore.getState().fetchAnalytics(selectedLocation.location_id);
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

	if (!isValidLocation(selectedLocation)) {
		return (
			<div className="mx-auto w-full h-full min-h-screen p-8">
				<div className="text-4xl font-black text-white">Ingredient Inventory</div>
				<p className="mt-4 text-sm text-white/60 max-w-xl">
					Select a location to manage ingredient stock.
				</p>
			</div>
		);
	}

	if (loading) return <div className="p-8 text-white/60">Loading...</div>;

	return (
		<div className="mx-auto w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div>
					<div className="text-4xl font-black text-white">Ingredient Inventory</div>
					<p className="mt-2 text-sm text-white/60 max-w-xl">
						Link ingredients from the Zorgo catalog to track raw stock at{" "}
						{selectedLocation.name}.
					</p>
				</div>
				<button
					type="button"
					onClick={() => openAddIngredientModal()}
					className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-3 text-sm font-semibold text-primaryBg hover:bg-faintWhite transition"
				>
					Link ingredient
					<Plus className="h-4 w-4" strokeWidth={3} />
				</button>
			</div>

			{ingredients.length === 0 ? (
				<div className="py-12 text-center text-white/60">
					No ingredients tracked at {selectedLocation.name} yet. Use &quot;Link
					ingredient&quot; to pick from the catalog.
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
