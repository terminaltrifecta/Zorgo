// Aggregate item counts across all currently visible orders, minus items the
// cook has individually marked complete. Mirrors ztech's dark surface rhythm.

'use client';

import { Order } from '@zorgo';

interface ItemsSidebarProps {
  orders: Order[];
  completed: { [key: number]: boolean[] };
}

export default function ItemsSidebar({ orders, completed }: ItemsSidebarProps) {
  const itemCounts = new Map<string, number>();
  orders.forEach((order) => {
    order.items.forEach((item, ind) => {
      if (completed[order.order_id]?.[ind]) return;
      const name = item.name || 'Unknown Item';
      itemCounts.set(name, (itemCounts.get(name) || 0) + item.quantity);
    });
  });

  const aggregated = Array.from(itemCounts.entries()).map(([name, quantity]) => ({ name, quantity }));

  return (
    <div className="w-80 bg-darkerBg p-6 flex flex-col h-screen border-l border-white/5">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-white/40 mb-6">
        Items Needed
      </h2>
      <div className="space-y-2 flex-1 overflow-y-auto">
        {aggregated.map((item, idx) => (
          <div
            key={idx}
            className="flex justify-between items-center bg-lighterBg border border-white/5 px-4 py-3 rounded-xl"
          >
            <span className="text-white/90 font-medium">{item.name}</span>
            <span className="text-white/60 font-semibold tabular-nums">x{item.quantity}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
