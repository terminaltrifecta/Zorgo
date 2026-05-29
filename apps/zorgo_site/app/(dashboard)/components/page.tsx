"use client";

import { useEffect, useMemo, useState } from "react";
import {
	openAddComponentModal,
	openComponentModal,
} from "@/components/ModalMounter";
import {
	InventoryStore,
	LocationStore,
	fetchTrackedComponentIds,
} from "@zorgo/universal";
import { Plus } from "lucide-react";
import { StockCard } from "@/components/inventory/StockCard";

export default function Page() {
	const components = InventoryStore((state) => state.components);
	const componentTypes = InventoryStore((state) => state.componentTypes);
	const componentsLoaded = InventoryStore((state) => state.componentsLoaded);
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
		let cancelled = false;
		(async () => {
			const ids = await fetchTrackedComponentIds(selectedLocation.location_id);
			if (!cancelled) setTrackedIds(ids);
		})();
		return () => {
			cancelled = true;
		};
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
		const map = new Map<string, (typeof forecast)[number]>();
		for (const f of forecast) {
			if (f.referenceType === "component") map.set(f.name, f);
		}
		return map;
	}, [forecast]);

	if (!componentsLoaded || !componentTypes) {
		return <div className="p-8 text-white/60">Loading...</div>;
	}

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
				<div>
					<div className="text-4xl font-black text-white">Manage Components</div>
					<p className="mt-2 text-sm text-white/60 max-w-xl">
						Define prep recipes here, then track stock at{" "}
						{selectedLocation?.name ?? "your location"}.
					</p>
				</div>
				<div className="flex flex-wrap gap-2 self-start">
					<button
						type="button"
						onClick={() => openComponentModal()}
						className="inline-flex items-center gap-2 rounded-xl border border-faintWhite px-4 py-3 text-sm font-semibold text-white hover:bg-lighterBg transition"
					>
						Create component
					</button>
					<button
						type="button"
						onClick={() => openAddComponentModal()}
						className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-primaryBg hover:bg-faintWhite transition"
					>
						Track at location
						<Plus className="h-4 w-4" strokeWidth={3} />
					</button>
				</div>
			</div>

			{isEmpty ? (
				<div className="py-12 text-center text-white/60">
					No components yet. Create a component first, then track it at your location.
				</div>
			) : (
				groupedComponents.map((group) => (
					<div className="flex flex-col gap-4 w-full" key={group.componentType.id}>
						<div className="text-2xl font-bold text-white">{group.componentType.type_name}</div>
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
							{group.components.map((component) => {
								const isFreshPrep = component.prep_ahead === false;
								const isTracked = trackedIds.has(component.id);
								const f = isTracked && !isFreshPrep
									? forecastByName.get(component.name)
									: undefined;
								const hint = selectedLocation
									? `Not tracked at ${selectedLocation.name}`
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
