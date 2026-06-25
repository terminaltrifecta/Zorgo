"use client";

import { useEffect, useMemo, useState } from "react";
import {
	openAddComponentModal,
	openComponentStockModal,
} from "@/components/ModalMounter";
import {
	InventoryStore,
	LocationStore,
	fetchTrackedComponentIds,
} from "@zorgo/universal";
import { Plus } from "lucide-react";
import { StockCard } from "@/components/inventory/StockCard";

function isValidLocation(
	location: { location_id: number; name?: string } | null | undefined,
): location is { location_id: number; name: string } {
	return location != null && location.location_id > 0;
}

export default function BatchPrepPage() {
	const components = InventoryStore((state) => state.components);
	const componentsLoaded = InventoryStore((state) => state.componentsLoaded);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const forecast = InventoryStore((s) => s.forecast);
	const analytics = InventoryStore((s) => s.analytics);
	const componentListVersion = InventoryStore((s) => s.componentListVersion);

	const [trackedIds, setTrackedIds] = useState<Set<number>>(new Set());

	useEffect(() => {
		if (!isValidLocation(selectedLocation)) {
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
		if (!isValidLocation(selectedLocation)) return;
		void InventoryStore.getState().fetchForecast(selectedLocation.location_id);
		void InventoryStore.getState().fetchAnalytics(selectedLocation.location_id);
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

	const batchComponents = useMemo(
		() =>
			components.filter(
				(c) => c.prep_ahead !== false && trackedIds.has(c.id),
			),
		[components, trackedIds],
	);

	if (!isValidLocation(selectedLocation)) {
		return (
			<div className="mx-auto w-full h-full min-h-screen p-8">
				<div className="text-4xl font-black text-white">Batch Prep</div>
				<p className="mt-4 text-sm text-white/60 max-w-xl">
					Select a location to manage batch prep stock.
				</p>
			</div>
		);
	}

	if (!componentsLoaded) {
		return <div className="p-8 text-white/60">Loading...</div>;
	}

	return (
		<div className="mx-auto w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div>
					<div className="text-4xl font-black text-white">Batch Prep</div>
					<p className="mt-2 text-sm text-white/60 max-w-xl">
						Track prep-ahead component batches at {selectedLocation.name}.
					</p>
				</div>
				<button
					type="button"
					onClick={() => openAddComponentModal({ prepAheadOnly: true })}
					className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-3 text-sm font-semibold text-primaryBg hover:bg-faintWhite transition"
				>
					Track batch
					<Plus className="h-4 w-4" strokeWidth={3} />
				</button>
			</div>

			{batchComponents.length === 0 ? (
				<div className="py-12 text-center text-white/60">
					No batch prep tracked at {selectedLocation.name} yet. Use &quot;Track
					batch&quot; to start tracking prep-ahead components.
				</div>
			) : (
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
					{batchComponents.map((component) => {
						const f = forecastByName.get(component.name);
						return (
							<StockCard
								key={component.id}
								name={component.name}
								forecast={f}
								lowConfidence={f ? lowConfidenceByRef.has(f.referenceId) : false}
								onOpen={() => openComponentStockModal(component)}
							/>
						);
					})}
				</div>
			)}
		</div>
	);
}
