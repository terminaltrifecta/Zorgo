// Aggregate component counts across all currently visible orders, minus items the
// cook has individually marked complete. Base recipe from item_components (item_id → component_id).
// Filters by component_type_id using categoryFilter. Stock from InventoryStore.

'use client';

import { useEffect } from 'react';
import { Order, OrderItem, Component } from '@zorgo';
import { getRandomColor } from '@zorgo/universal/utils/misc';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';
import { useLocationStore } from '@zorgo/universal/store/LocationStore';

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getComponentColorStyles(name: string, id?: number) {
  const hex = getRandomColor(name || String(id ?? 0));
  return {
    hex,
    text: { color: hex },
    dot: { backgroundColor: hexToRgba(hex, 0.25), borderColor: hexToRgba(hex, 0.45), borderWidth: 1 },
    border: { borderColor: hexToRgba(hex, 0.35) },
  };
}

/** order_id → order_item_id → done */
export type ItemCompletionMap = Record<number, Record<number, boolean>>;

interface ComponentsSidebarProps {
  orders: Order[];
  completed: ItemCompletionMap;
  recentlyAddedNames?: Set<string>;
}

export function getAllowedComponents(
  item: OrderItem,
  includeCategoryIds: number[],
  excludeCategoryIds: number[],
  itemComponents: { item_id: number; component_id: number; servings_per_item: number }[],
  inventoryComponents: Component[],
): Array<{ component: Component; quantity: number }> {
  if (item.status === 'removed' || item.order_item_id == null) return [];

  const componentMap = new Map<number, { component: Component; quantity: number }>();

  const removedIds = new Set(
    (item.components || [])
      .filter((c) => c.quantity_servings === 0)
      .map((c) => c.id),
  );

  // Base recipe: item_components rows for this item_id
  for (const row of itemComponents) {
    if (row.item_id !== item.item_id || removedIds.has(row.component_id)) continue;
    const meta = inventoryComponents.find((c) => c.id === row.component_id);
    if (!meta) continue;
    componentMap.set(row.component_id, {
      component: meta,
      quantity: row.servings_per_item || 1,
    });
  }

  // Rule-based component selections on the order line
  for (const rule of item.selections || []) {
    for (const s of rule.selections) {
      if (s.type !== 'component') continue;
      const existing = componentMap.get(s.id);
      if (existing) {
        existing.quantity += s.quantity;
      } else {
        const meta = inventoryComponents.find((c) => c.id === s.id);
        componentMap.set(s.id, {
          component: meta ?? ({ id: s.id, name: s.name, component_type_id: 0 } as Component),
          quantity: s.quantity,
        });
      }
    }
  }

  const result: Array<{ component: Component; quantity: number }> = [];
  componentMap.forEach(({ component, quantity }) => {
    const typeId = component.component_type_id;
    let allowed = true;
    if (includeCategoryIds.length > 0) {
      allowed = includeCategoryIds.includes(typeId);
    } else if (excludeCategoryIds.length > 0) {
      allowed = !excludeCategoryIds.includes(typeId);
    }
    if (allowed) {
      result.push({ component, quantity: quantity * item.quantity });
    }
  });

  return result;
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
  const loadComponents = useInventoryStore((state) => state.loadComponents);
  const componentsLoaded = useInventoryStore((state) => state.componentsLoaded);

  useEffect(() => {
    if (locationId) {
      void fetchStock(locationId);
      if (!componentsLoaded) {
        void loadComponents();
      }
    }
  }, [locationId, fetchStock, componentsLoaded, loadComponents]);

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
              className={`flex flex-col px-4 py-3 rounded-xl border bg-lighterBg transition-all ${
                isRecent ? 'border-dashed border-white/20' : ''
              }`}
              style={isRecent ? undefined : color.border}
            >
              <div className="flex justify-between items-center w-full">
                <span className="font-semibold" style={color.text}>{component.name}</span>
                <span className="font-bold tabular-nums" style={color.text}>x{Number(quantity.toFixed(2))}</span>
              </div>
              {stockText ? (
                <div className={`text-xs mt-1 font-medium ${stockColorClass}`}>{stockText}</div>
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
