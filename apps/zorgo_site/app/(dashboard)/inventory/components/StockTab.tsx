"use client";

import { useState, useMemo } from "react";
import { InventoryStore, type ForecastItem } from "@zorgo";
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
import { DetailPanel } from "./DetailPanel";
import { Search } from "lucide-react";

interface StockTabProps {
	referenceType: "ingredient" | "component";
	locationId: number;
	franchiseId: number;
}

function formatHours(h: number | null): string {
	if (h === null) return "—";
	if (h === 0) return "Empty";
	if (h < 24) return `${h.toFixed(1)}h`;
	const days = h / 24;
	return `${days.toFixed(1)}d`;
}

function formatQuantity(qty: number, unit: string | null, gramsPerUnit: number | null): string {
	if (gramsPerUnit && gramsPerUnit > 0 && unit && unit !== "g") {
		const converted = qty / gramsPerUnit;
		const rounded = converted % 1 === 0 ? converted.toString() : converted.toFixed(1);
		return `${rounded} ${unit}${converted !== 1 ? "s" : ""}`;
	}
	const rounded = qty % 1 === 0 ? qty.toString() : qty.toFixed(1);
	return unit ? `${rounded} ${unit}` : `${rounded}g`;
}

export function StockTab({ referenceType, locationId, franchiseId }: StockTabProps) {
	const forecast = InventoryStore((s) => s.forecast);
	const stock = InventoryStore((s) => s.stock);
	const forecastLoading = InventoryStore((s) => s.forecastLoading);
	const stockLoading = InventoryStore((s) => s.stockLoading);
	const [search, setSearch] = useState("");
	const [selectedItem, setSelectedItem] = useState<ForecastItem | null>(null);

	const hasForecast = forecast.some((f) => f.referenceType === referenceType);

	const items = useMemo<ForecastItem[]>(() => {
		if (hasForecast) {
			return forecast.filter((f) => f.referenceType === referenceType);
		}
		return stock
			.filter((s) => s.referenceType === referenceType)
			.map((s) => ({
				referenceId: s.referenceId,
				referenceType: s.referenceType as "ingredient" | "component",
				name: s.name,
				currentStock: s.currentQuantity,
				displayUnit: s.displayUnit ?? null,
				gramsPerUnit: null,
				hoursUntilEmpty: null,
				comfortableLevel: null,
				restockCount: 0,
				status: (s.currentQuantity <= s.lowThreshold ? "red" : "green") as "red" | "green",
			}));
	}, [forecast, stock, referenceType, hasForecast]);

	const filtered = useMemo(() => {
		if (!search) return items;
		const q = search.toLowerCase();
		return items.filter((f) => f.name.toLowerCase().includes(q));
	}, [items, search]);

	const isLoading = (forecastLoading || stockLoading) && items.length === 0;

	if (isLoading) {
		return <div className="py-12 text-center text-muted-foreground">Loading stock data...</div>;
	}

	return (
		<>
			<div className="flex flex-col gap-4 mt-4">
				<div className="relative max-w-sm">
					<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
					<Input
						placeholder={`Search ${referenceType}s...`}
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						className="pl-9"
					/>
				</div>

				{filtered.length === 0 ? (
					<div className="py-12 text-center text-muted-foreground">
						{search ? "No results found." : `No ${referenceType}s tracked yet.`}
					</div>
				) : (
					<div className="rounded-lg border">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Name</TableHead>
									<TableHead className="text-right">Current Stock</TableHead>
									<TableHead className="text-right">Comfortable</TableHead>
									<TableHead className="text-right">Runout</TableHead>
									<TableHead className="text-center">Status</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{filtered.map((item) => (
									<TableRow
										key={`${item.referenceType}:${item.referenceId}`}
										className="cursor-pointer"
										onClick={() => setSelectedItem(item)}
									>
										<TableCell className="font-medium">{item.name}</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatQuantity(item.currentStock, item.displayUnit, item.gramsPerUnit)}
										</TableCell>
										<TableCell className="text-right tabular-nums text-muted-foreground">
											{item.comfortableLevel !== null
												? formatQuantity(item.comfortableLevel, item.displayUnit, item.gramsPerUnit)
												: "—"}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatHours(item.hoursUntilEmpty)}
										</TableCell>
										<TableCell className="text-center">
											<StatusBadge status={item.status} />
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				)}
			</div>

			<DetailPanel
				item={selectedItem}
				locationId={locationId}
				franchiseId={franchiseId}
				onClose={() => setSelectedItem(null)}
			/>
		</>
	);
}
