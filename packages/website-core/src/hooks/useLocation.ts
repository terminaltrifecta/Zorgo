"use client";
import { LocationStore } from "@zorgo/universal/store";

export function useLocation() {
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const store = LocationStore.getState();

	// Validate that selectedLocation belongs to current franchise
	const validatedSelectedLocation = selectedLocation?.location_id &&
		selectedLocation.franchise_id === franchiseId
		? selectedLocation
		: null;

	return {
		locations: locations.filter(loc => loc.franchise_id === franchiseId),
		selectedLocation: validatedSelectedLocation,
		setSelectedLocation: store.setSelectedLocation,
		loadLocations: () => store.fetchLocations(),
	};
}
