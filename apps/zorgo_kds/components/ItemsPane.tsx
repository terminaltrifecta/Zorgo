// "Items Needed": whole menu items owed across all live tickets, summed by item_id — the cook's
// "how many to make" glance. Static right sidebar with clock + settings.

'use client';

import { Settings } from 'lucide-react';
import type { Order } from '@zorgo';
import { getRandomColor } from '@zorgo/universal/utils/misc';
import type { ItemCompletionMap } from '@/lib/kdsComponents';
import { aggregateOrderItems } from '@/lib/kdsAggregation';
import Clock from '@/components/Clock';

interface ItemsPaneProps {
	orders: Order[];
	completed: ItemCompletionMap;
	recentlyAddedNames?: Set<string>;
	onSettings: () => void;
}

/** One row in the Items Needed list: name + count, with a per-item accent rail. */
function ItemChip({ name, quantity, isRecent }: { name: string; quantity: number; isRecent: boolean }) {
	return (
		<div
			className={`relative flex justify-between items-center gap-3 overflow-hidden pl-5 pr-4 py-3 rounded-xl border bg-lighterBg transition-all ${
				isRecent ? 'border-dashed border-white/20' : 'border-white/5'
			}`}
		>
			<div
				aria-hidden
				className="absolute left-2 top-2.5 bottom-2.5 w-1 rounded-full pointer-events-none"
				style={{ backgroundColor: getRandomColor(name) }}
			/>
			<span className="relative font-semibold text-white/90 truncate min-w-0">{name}</span>
			<span className="relative font-bold tabular-nums text-white/70 shrink-0">
				x{Number(quantity.toFixed(2))}
			</span>
		</div>
	);
}

export default function ItemsPane({ orders, completed, recentlyAddedNames, onSettings }: ItemsPaneProps) {
	const aggregated = aggregateOrderItems(orders, completed);

	return (
		<div className="h-full w-full flex flex-col bg-darkerBg border-l border-white/10">
			<div className="flex justify-between items-baseline px-6 pt-6 pb-4 shrink-0">
				<h2 className="text-xs font-semibold uppercase tracking-widest text-white/40">Items Needed</h2>
				<Clock className="text-xl font-semibold text-white tabular-nums tracking-tight" />
			</div>

			<div className="space-y-2 flex-1 overflow-y-auto px-6 min-h-0">
				{aggregated.map(({ itemId, name, quantity }) => (
					<ItemChip
						key={itemId}
						name={name}
						quantity={quantity}
						isRecent={!!recentlyAddedNames?.has(name)}
					/>
				))}
				{aggregated.length === 0 ? (
					<p className="text-sm text-white/40 text-center mt-8">No items pending.</p>
				) : null}
			</div>

			<div className="p-6 shrink-0 flex justify-end">
				<button
					type="button"
					onClick={onSettings}
					className="w-12 h-12 rounded-xl bg-lighterBg border border-white/10 hover:border-white/30 flex items-center justify-center transition-colors"
					aria-label="Settings"
				>
					<Settings className="w-5 h-5 text-white/80" />
				</button>
			</div>
		</div>
	);
}
