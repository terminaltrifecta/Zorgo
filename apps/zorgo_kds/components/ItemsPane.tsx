// "Items Needed": whole menu items owed across all live tickets, summed by item_id — the cook's
// "how many to make" glance. Neutral by design (no per-item color); color stays reserved for the
// Components pane, which also keeps the two columns visually distinct.

'use client';

import type { Order } from '@zorgo';
import type { ItemCompletionMap } from '@/lib/kdsComponents';
import { aggregateOrderItems } from '@/lib/kdsAggregation';
import PrepPane from '@/components/PrepPane';

interface ItemsPaneProps {
	orders: Order[];
	completed: ItemCompletionMap;
	recentlyAddedNames?: Set<string>;
}

export default function ItemsPane({ orders, completed, recentlyAddedNames }: ItemsPaneProps) {
	const aggregated = aggregateOrderItems(orders, completed);

	return (
		<PrepPane title="Items Needed" emptyText="No items pending." isEmpty={aggregated.length === 0}>
			{aggregated.map(({ itemId, name, quantity }) => {
				const isRecent = recentlyAddedNames?.has(name);
				return (
					<div
						key={itemId}
						className={`flex justify-between items-center gap-3 px-4 py-3 rounded-xl border bg-lighterBg transition-all ${
							isRecent ? 'border-dashed border-white/20' : 'border-white/5'
						}`}
					>
						<span className="font-semibold text-white/90 truncate min-w-0">{name}</span>
						<span className="font-bold tabular-nums text-white/70 shrink-0">x{Number(quantity.toFixed(2))}</span>
					</div>
				);
			})}
		</PrepPane>
	);
}
