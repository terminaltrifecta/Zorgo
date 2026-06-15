// Aggregate component counts across all currently visible orders, minus items the
// cook has individually marked complete. Base recipe from item_components (item_id → component_id).
// Filters by component_type_id using categoryFilter. Stock from InventoryStore.

'use client';

import { useEffect } from 'react';
import type { Order, Component } from '@zorgo';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import {
	getAllowedComponents,
	getComponentColorStyles,
	type ItemCompletionMap,
} from '@/lib/kdsComponents';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';
import { useLocationStore } from '@zorgo/universal/store/LocationStore';

export type { ItemCompletionMap };

interface ComponentsSidebarProps {
	orders: Order[];
	completed: ItemCompletionMap;
	recentlyAddedNames?: Set<string>;
}

export default function ComponentsSidebar({ orders, completed, recentlyAddedNames }: ComponentsSidebarProps) {
	const settings = useKdsDeviceSettings();
	const filter = settings.categoryFilter;
	const includeCategoryIds = filter?.includeCategoryIds ?? [];
	const excludeCategoryIds = filter?.excludeCategoryIds ?? [];

	const inventoryComponents = useInventoryStore((state) => state.components);
	const itemComponents = useInventoryStore((state) => state.itemComponents);

	const locationId = useLocationStore((state) => state.selectedLocation?.location_id);
	const stock = useInventoryStore((state) => state.stock);
	const fetchStock = useInventoryStore((state) => state.fetchStock);

	useEffect(() => {
		if (locationId) void fetchStock(locationId);
	}, [locationId, fetchStock]);

	const componentCounts = new Map<number, { component: Component; quantity: number }>();

	for (const order of orders) {
		for (const item of order.items) {
			if (item.status === 'removed' || item.order_item_id == null) continue;
			if (completed[order.order_id]?.[item.order_item_id]) continue;

			const allowed = getAllowedComponents(
				item,
				includeCategoryIds,
				excludeCategoryIds,
				itemComponents,
				inventoryComponents,
			);
			for (const { component, quantity } of allowed) {
				const existing = componentCounts.get(component.id);
				if (existing) existing.quantity += quantity;
				else componentCounts.set(component.id, { component, quantity });
			}
		}
	}

	const aggregated = Array.from(componentCounts.values()).sort((a, b) =>
		a.component.name.localeCompare(b.component.name),
	);

	return (
		<div className="w-80 bg-darkerBg p-6 flex flex-col h-screen border-l border-white/5">
			<h2 className="text-xs font-semibold uppercase tracking-widest text-white/40 mb-6">
				Components Needed
			</h2>
			<div className="space-y-2 flex-1 overflow-y-auto">
				{aggregated.map(({ component, quantity }) => {
					const isRecent = recentlyAddedNames?.has(component.name);
					const color = getComponentColorStyles(component.name, component.id);
					const stockItem = stock.find(
						(s) => s.referenceType === 'component' && s.referenceId === component.id,
					);

					let stockText = '';
					let stockColorClass = 'text-white/40';
					if (stockItem) {
						const qty = stockItem.currentQuantity;
						const threshold = stockItem.lowThreshold;
						if (qty <= 0) {
							stockText = 'Out of Stock';
							stockColorClass = 'text-[#c4a49b]';
						} else if (qty <= threshold) {
							stockText = `Low Stock (${qty})`;
							stockColorClass = 'text-[#c4b99b]';
						} else {
							stockText = `${qty} in stock`;
							stockColorClass = 'text-white/30';
						}
					}

					return (
						<div
							key={component.id}
							className={`relative flex flex-col overflow-hidden pl-5 pr-4 py-3 rounded-xl border bg-lighterBg transition-all ${
								isRecent ? 'border-dashed border-white/20' : 'border-white/5'
							}`}
						>
							{/* Soft, on-brand color placement: whisper-thin row wash + a floating accent capsule. */}
							<div aria-hidden className="absolute inset-0 pointer-events-none" style={color.tint} />
							<div aria-hidden className="absolute left-2 top-2.5 bottom-2.5 w-1 rounded-full pointer-events-none" style={color.bar} />
							<div className="relative flex justify-between items-center w-full">
								<span className="font-semibold text-white/90">{component.name}</span>
								<span className="font-bold tabular-nums text-white/70">x{Number(quantity.toFixed(2))}</span>
							</div>
							{stockText ? (
								<div className={`relative text-xs mt-1 font-medium ${stockColorClass}`}>{stockText}</div>
							) : null}
						</div>
					);
				})}
				{aggregated.length === 0 ? (
					<p className="text-sm text-white/40 text-center mt-8">No components needed.</p>
				) : null}
			</div>
		</div>
	);
}
