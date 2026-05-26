"use client";

import { useEffect, useMemo, useState } from "react";
import { openAddComponentModal, openComponentModal } from "@/components/ModalMounter";
import { Button } from "@/components/ui/button";
import {
	ComponentIngredientStore,
	InventoryStore,
	LocationStore,
	supabase,
} from "@zorgo/universal";
import { Plus } from "lucide-react";
import { StockCard } from "@/components/inventory/StockCard";

export default function Page() {
	const components = ComponentIngredientStore((state) => state.components);
	const componentTypes = ComponentIngredientStore((state) => state.componentTypes);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const forecast = InventoryStore((s) => s.forecast);
	const analytics = InventoryStore((s) => s.analytics);
	const componentListVersion = InventoryStore((s) => s.componentListVersion);

	const [trackedIds, setTrackedIds] = useState<Set<number>>(new Set());

	useEffect(() => {
		if (!selectedLocation?.location_id) {
			setTrackedIds(new Set());
			return;
		}
		(async () => {
			const { data } = await supabase
				.from("location_components")
				.select("component_id")
				.eq("location_id", selectedLocation.location_id);
			setTrackedIds(new Set((data ?? []).map((r: any) => r.component_id)));
		})();
	}, [selectedLocation?.location_id, componentListVersion]);

	useEffect(() => {
		if (!selectedLocation) return;
		InventoryStore.getState().fetchForecast(selectedLocation.location_id);
		InventoryStore.getState().fetchAnalytics(selectedLocation.location_id);
	}, [selectedLocation?.location_id]);

	const lowConfidenceByRef = useMemo(() => {
		const set = new Set<number>();
		for (const c of analytics?.confidence ?? []) {
			if (c.referenceType !== "component") continue;
			if (c.score != null && c.score < 0.5 && c.correctionCount >= 3) {
				set.add(c.referenceId);
			}
		}
		return set;
	}, [analytics]);

	const forecastByName = useMemo(() => {
		const map = new Map<string, ReturnType<typeof Object>>();
		for (const f of forecast) {
			if (f.referenceType === "component") map.set(f.name, f as any);
		}
		return map;
	}, [forecast]);

	if (!components || !componentTypes) return <div>Loading...</div>;

	const groupedComponents = componentTypes
		.map((componentType) => ({
			componentType,
			components: components.filter((c) => c.component_type_id === componentType.id),
		}))
		.filter((g) => g.components.length > 0);

	const isEmpty = components.length === 0;

	return (
		<div className="mx-auto w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl font-black">Manage Components</div>
				<Button
					onClick={() => openAddComponentModal()}
					className="bg-zirple-200 text-white p-3 rounded-md hover:shadow-md hover:bg-zirple-300 transition"
				>
					<div className="text-lg">Add Component</div>
					<Plus strokeWidth={3} />
				</Button>
			</div>

			{isEmpty ? (
				<div className="py-12 text-center text-muted-foreground">
					No components yet. Click &quot;Add Component&quot; to create one.
				</div>
			) : (
				groupedComponents.map((group) => (
					<div className="flex flex-col gap-4 w-full" key={group.componentType.id}>
						<div className="text-2xl font-bold">{group.componentType.type_name}</div>
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
							{group.components.map((component) => {
								const isFreshPrep = component.prep_ahead === false;
								const isTracked = trackedIds.has(component.id);
								const f = isTracked && !isFreshPrep
									? (forecastByName.get(component.name) as any)
									: undefined;
								const hint = selectedLocation
									? `Not stocked at ${selectedLocation.name}`
									: "Select a location to view stock";
								return (
									<StockCard
										key={component.id}
										name={component.name}
										forecast={f}
										freshPrep={isFreshPrep}
										lowConfidence={f ? lowConfidenceByRef.has(f.referenceId) : false}
										notSetupHint={hint}
										onOpen={() => openComponentModal(component)}
									/>
								);
							})}
						</div>
					</div>
				))
			)}
		</div>
	);
}
