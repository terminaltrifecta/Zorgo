import { LocationStore } from "@zorgo/universal/store";

export function useLocation() {
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const store = LocationStore.getState();

	return {
		locations,
		selectedLocation: selectedLocation?.location_id ? selectedLocation : null,
		setSelectedLocation: store.setSelectedLocation,
		loadLocations: () => store.fetchLocations(),
	};
}
