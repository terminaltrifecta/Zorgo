"use client";

import { useEffect, useMemo } from "react";
import { LocationStore, InventoryStore } from "@zorgo";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { StockTab } from "./components/StockTab";
import { ItemImpactTab } from "./components/ItemImpactTab";
import { AnalyticsTab } from "./components/AnalyticsTab";
import { Truck, MapPin } from "lucide-react";

export default function InventoryPage() {
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const locations = LocationStore((s) => s.locations);
	const setSelectedLocation = LocationStore((s) => s.setSelectedLocation);
	const storeFranchiseId = LocationStore((s) => s.franchiseId);
	const franchiseId = storeFranchiseId ?? selectedLocation?.franchise_id ?? 0;

	const realLocations = useMemo(
		() => locations.filter((l) => l.location_id !== 0),
		[locations],
	);

	const activeLocation = useMemo(() => {
		if (selectedLocation && selectedLocation.location_id !== 0) return selectedLocation;
		return realLocations[0] ?? null;
	}, [selectedLocation, realLocations]);

	const locationId = activeLocation?.location_id;

	useEffect(() => {
		if (!locationId) return;
		InventoryStore.getState().fetchStock(locationId);
		InventoryStore.getState().fetchForecast(locationId);
	}, [locationId]);

	if (!locationId && locations.length === 0 && !storeFranchiseId) {
		return (
			<div className="flex items-center justify-center min-h-[60vh]">
				<p className="text-muted-foreground">Loading...</p>
			</div>
		);
	}

	if (!locationId) {
		return (
			<div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
				<div className="p-4 rounded-full bg-muted">
					<MapPin className="w-10 h-10 text-muted-foreground" />
				</div>
				<div className="text-center">
					<p className="text-lg font-medium">No locations found</p>
					<p className="text-sm text-muted-foreground mt-1">
						Create a location in the Franchise tab to start tracking inventory.
					</p>
				</div>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-6 max-w-7xl mx-auto">
			<div className="flex items-center justify-between">
				<div>
					<p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Inventory Management</p>
					<h1 className="text-2xl font-semibold">{activeLocation?.name ?? "Inventory"}</h1>
				</div>
				{realLocations.length > 1 && (
					<Select
						value={locationId.toString()}
						onValueChange={(val) => {
							const loc = realLocations.find((l) => l.location_id === parseInt(val));
							if (loc) setSelectedLocation(loc);
						}}
					>
						<SelectTrigger className="w-[200px]">
							<div className="flex items-center gap-2">
								<MapPin className="h-4 w-4 text-muted-foreground" />
								<SelectValue />
							</div>
						</SelectTrigger>
						<SelectContent>
							{realLocations.map((loc) => (
								<SelectItem key={loc.location_id} value={loc.location_id.toString()}>
									{loc.name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</div>

			<Tabs defaultValue="ingredients">
				<TabsList>
					<TabsTrigger value="ingredients">Ingredients</TabsTrigger>
					<TabsTrigger value="components">Components</TabsTrigger>
					<TabsTrigger value="items">Items</TabsTrigger>
					<TabsTrigger value="suppliers">Suppliers</TabsTrigger>
					<TabsTrigger value="analytics">Analytics</TabsTrigger>
				</TabsList>

				<TabsContent value="ingredients">
					<StockTab referenceType="ingredient" locationId={locationId} franchiseId={franchiseId} />
				</TabsContent>

				<TabsContent value="components">
					<StockTab referenceType="component" locationId={locationId} franchiseId={franchiseId} />
				</TabsContent>

				<TabsContent value="items">
					<ItemImpactTab franchiseId={franchiseId} />
				</TabsContent>

				<TabsContent value="suppliers">
					<div className="flex flex-col items-center justify-center py-24 gap-4">
						<div className="p-4 rounded-full bg-muted">
							<Truck className="w-10 h-10 text-muted-foreground" />
						</div>
						<div className="text-center">
							<p className="text-lg font-medium">Supplier management coming soon</p>
							<p className="text-sm text-muted-foreground mt-1">Track suppliers and automate reorder workflows.</p>
						</div>
					</div>
				</TabsContent>

				<TabsContent value="analytics">
					<AnalyticsTab locationId={locationId} />
				</TabsContent>
			</Tabs>
		</div>
	);
}
