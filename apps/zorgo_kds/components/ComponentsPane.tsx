// "Components Needed": raw components owed across all live tickets (respecting the station's
// category filter), with per-component stock status. The muted color-accent treatment (soft
// capsule + row tint) lives here; the Items pane stays neutral.

'use client';

import { useEffect } from 'react';
import type { Order } from '@zorgo';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import { getComponentColorStyles, type ItemCompletionMap } from '@/lib/kdsComponents';
import { aggregateOrderComponents } from '@/lib/kdsAggregation';
import PrepPane from '@/components/PrepPane';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';
import { useLocationStore } from '@zorgo/universal/store/LocationStore';

interface ComponentsPaneProps {
	orders: Order[];
	completed: ItemCompletionMap;
	recentlyAddedNames?: Set<string>;
}

export default function ComponentsPane({ orders, completed, recentlyAddedNames }: ComponentsPaneProps) {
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

	const aggregated = aggregateOrderComponents(
		orders,
		completed,
		includeCategoryIds,
		excludeCategoryIds,
		itemComponents,
		inventoryComponents,
	);

	return (
		<PrepPane title="Components Needed" emptyText="No components needed." isEmpty={aggregated.length === 0}>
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
							<span className="font-semibold text-white/90 truncate min-w-0">{component.name}</span>
							<span className="font-bold tabular-nums text-white/70 shrink-0">x{Number(quantity.toFixed(2))}</span>
						</div>
						{stockText ? (
							<div className={`relative text-xs mt-1 font-medium ${stockColorClass}`}>{stockText}</div>
						) : null}
					</div>
				);
			})}
		</PrepPane>
	);
}
