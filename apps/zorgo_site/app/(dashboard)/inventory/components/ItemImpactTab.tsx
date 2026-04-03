"use client";

import { useMemo, useState } from "react";
import { MenuStore, InventoryStore, type ForecastItem } from "@zorgo";
import {
	Table,
	TableHeader,
	TableBody,
	TableRow,
	TableHead,
	TableCell,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "./StatusBadge";
import { Search, AlertTriangle } from "lucide-react";

interface ItemImpactProps {
	franchiseId: number;
}

interface ItemStock {
	itemId: number;
	name: string;
	bottleneck: ForecastItem | null;
	components: { name: string; forecast: ForecastItem | null }[];
}

export function ItemImpactTab({ franchiseId }: ItemImpactProps) {
	const menuItems = MenuStore((s) => s.items);
	const allComponents = MenuStore((s) => s.components);
	const forecast = InventoryStore((s) => s.forecast);
	const [search, setSearch] = useState("");

	const forecastByName = useMemo(() => {
		const map = new Map<string, ForecastItem>();
		for (const f of forecast) {
			map.set(f.name.toLowerCase(), f);
		}
		return map;
	}, [forecast]);

	const itemStocks = useMemo<ItemStock[]>(() => {
		if (!menuItems?.length) return [];

		const results: ItemStock[] = [];

		for (const mi of menuItems) {
			for (const variant of mi.variants || []) {
				const comps = (allComponents || []).filter(
					(c) => c.item_id === variant.item_id,
				);

				const mapped = comps.map((c) => ({
					name: c.name,
					forecast: forecastByName.get(c.name.toLowerCase()) ?? null,
				}));

				let bottleneck: ForecastItem | null = null;
				for (const m of mapped) {
					if (!m.forecast) continue;
					if (
						!bottleneck ||
						(m.forecast.hoursUntilEmpty !== null &&
							(bottleneck.hoursUntilEmpty === null ||
								m.forecast.hoursUntilEmpty < bottleneck.hoursUntilEmpty))
					) {
						bottleneck = m.forecast;
					}
				}

				results.push({
					itemId: variant.item_id,
					name: variant.name ?? mi.name,
					bottleneck,
					components: mapped,
				});
			}
		}

		results.sort((a, b) => {
			const ah = a.bottleneck?.hoursUntilEmpty ?? Infinity;
			const bh = b.bottleneck?.hoursUntilEmpty ?? Infinity;
			return ah - bh;
		});

		return results;
	}, [menuItems, allComponents, forecastByName]);

	const filtered = useMemo(() => {
		if (!search) return itemStocks;
		const q = search.toLowerCase();
		return itemStocks.filter((i) => i.name.toLowerCase().includes(q));
	}, [itemStocks, search]);

	if (menuItems === undefined || menuItems === null) {
		return <div className="py-12 text-center text-muted-foreground">Loading menu items...</div>;
	}

	if (menuItems.length === 0) {
		return (
			<div className="py-12 text-center text-muted-foreground">
				No menu items configured for this franchise yet. Add items in the Menu tab to see stock impact analysis.
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-4 mt-4">
			<div className="relative max-w-sm">
				<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
				<Input
					placeholder="Search items..."
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					className="pl-9"
				/>
			</div>

			{filtered.length === 0 ? (
				<div className="py-12 text-center text-muted-foreground">
					{search ? "No results found." : "No items to display."}
				</div>
			) : (
				<div className="rounded-lg border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Item</TableHead>
								<TableHead>Components</TableHead>
								<TableHead className="text-right">Bottleneck</TableHead>
								<TableHead className="text-center">Status</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{filtered.map((item) => (
								<TableRow key={item.itemId}>
									<TableCell className="font-medium">{item.name}</TableCell>
									<TableCell>
										<div className="flex flex-wrap gap-1">
											{item.components.map((c, i) => (
												<span
													key={i}
												className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs ${
													c.forecast?.status === "red"
														? "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
														: c.forecast?.status === "yellow"
															? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
															: "bg-muted text-muted-foreground"
												}`}
												>
													{c.name}
												</span>
											))}
										</div>
									</TableCell>
									<TableCell className="text-right">
										{item.bottleneck ? (
											<span className="inline-flex items-center gap-1.5 text-sm">
												{item.bottleneck.status === "red" && (
													<AlertTriangle className="h-3.5 w-3.5 text-red-500" />
												)}
												<span className="tabular-nums">
													{item.bottleneck.hoursUntilEmpty === null
														? "—"
														: item.bottleneck.hoursUntilEmpty === 0
															? "Now"
															: item.bottleneck.hoursUntilEmpty < 24
																? `${item.bottleneck.hoursUntilEmpty.toFixed(1)}h`
																: `${(item.bottleneck.hoursUntilEmpty / 24).toFixed(1)}d`}
												</span>
												<span className="text-muted-foreground text-xs truncate max-w-[80px]">
													({item.bottleneck.name})
												</span>
											</span>
										) : (
											<span className="text-muted-foreground">—</span>
										)}
									</TableCell>
									<TableCell className="text-center">
										{item.bottleneck ? (
											<StatusBadge status={item.bottleneck.status} />
										) : (
											<span className="text-xs text-muted-foreground">N/A</span>
										)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}
		</div>
	);
}
