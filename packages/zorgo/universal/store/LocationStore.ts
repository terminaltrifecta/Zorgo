import { create } from "zustand";
import { supabase as universalSupabase } from "../utils/supabase";
import { Franchise, Location } from "../interfaces";
import { isLocationClosedByWeeklySchedule } from "../utils/locationOrderingAvailability";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import {
	createLocation,
	deleteLocation,
	getLocationDataByApiKey,
	getLocationDataByUserId,
	setForceClose,
	updateLocation,
	updateFranchise,
} from "../utils/locationUtils";

export type NavScope = "account" | "franchise" | "location";

interface LocationState {
	selectedLocation: Location | null;
	locations: Location[];
	franchiseId?: number;
	franchises: Franchise[];
	userId: string | null;
	navScope: NavScope;
	// public actions

	getCurrentLocation: () => Location | null;
	getIsCurrentLocationOpen: () => boolean;
	getAllLocations: () => Location[];

	initialize: ({
		userId,
		apiKey,
	}: {
		userId?: string;
		apiKey?: string;
	}) => Promise<void>;

	setSelectedLocation: (location: Location) => void;
	setFranchiseId: (franchiseId: number) => void;

	enterFranchise: (franchiseId: number) => void;
	enterLocation: (location: Location) => void;
	exitToFranchise: () => void;
	exitToAccount: () => void;

	// ztech stuff
	setForceClose: (value: boolean, locationId: number) => Promise<void>;

	updateLocation: (
		updates: Partial<Location>,
		location: Location,
	) => Promise<void>;

	createLocation: (locationData: Partial<Location>) => Promise<Location>;
	deleteLocation: (locationId: number) => Promise<void>;

	updateFranchise: (
		originalFranchise: Franchise,
		updates: Partial<Franchise>,
	) => Promise<Franchise>;
}

export const useLocationStore = create<LocationState>()(
	persist(
		devtools((set, get) => ({
			selectedLocation: null,
			franchises: [],
			locations: [],
			supabaseClient: universalSupabase,
			userId: null,
			navScope: "franchise",

			initialize: async ({
				userId,
				apiKey,
			}: {
				userId?: string;
				apiKey?: string;
			}) => {
				if (userId) {
					set({ userId });
				}

				if (apiKey) {
					const { locations, franchises } =
						await getLocationDataByApiKey(apiKey);
					set({ locations, franchises });
				} else if (userId) {
					const { locations, franchises } =
						await getLocationDataByUserId(userId);
					set({ locations, franchises });
				}

				const { locations, selectedLocation, franchiseId } = get();

				const refreshedSelected = selectedLocation
					? locations.find(
							(l) => l.location_id === selectedLocation.location_id,
						)
					: null;

				if (refreshedSelected) {
					set({
						selectedLocation: refreshedSelected,
						franchiseId: refreshedSelected.franchise_id,
					});
				} else if (
					franchiseId &&
					locations.some((l) => l.franchise_id === franchiseId)
				) {
					const nextLocation =
						locations.find(
							(l) => l.franchise_id === franchiseId && l.location_id !== 0,
						) ??
						locations.find((l) => l.franchise_id === franchiseId) ??
						null;
					set({ selectedLocation: nextLocation, franchiseId });
				} else if (locations.length > 0) {
					const defaultLocation = locations[0];
					if (defaultLocation) {
						set({
							selectedLocation: defaultLocation,
							franchiseId: defaultLocation.franchise_id,
						});
					}
				}
			},

			getCurrentLocation: () => {
				return get().selectedLocation;
			},

			getIsCurrentLocationOpen: () => {
				const currentLocation = get().selectedLocation;
				if (!currentLocation) return false;
				return !isLocationClosedByWeeklySchedule(new Date(), currentLocation);
			},

			getAllLocations: () => {
				return get().locations;
			},

			// requires locationId
			setForceClose: async (value: boolean, locationId: number) => {
				await setForceClose(locationId, value);
				set((state) => ({
					locations: state.locations.map((l) =>
						l.location_id === locationId ? { ...l, force_close: value } : l,
					),
					selectedLocation:
						state.selectedLocation?.location_id === locationId
							? { ...state.selectedLocation, force_close: value }
							: state.selectedLocation,
				}));
			},

			// setter
			setSelectedLocation: (location: Location) => {
				set({ selectedLocation: location });
				set({ franchiseId: location.franchise_id });
			},

			setFranchiseId: (franchiseId: number) => {
				set({ franchiseId });

				if (get().selectedLocation?.franchise_id !== franchiseId) {
					const nextLocation =
						get().locations.find(
							(l) => l.franchise_id === franchiseId && l.location_id !== 0,
						) ??
						get().locations.find((l) => l.franchise_id === franchiseId) ??
						null;
					set({ selectedLocation: nextLocation });
				}
			},

			enterFranchise: (franchiseId: number) => {
				const state = get();
				set({ franchiseId, navScope: "franchise" });
				if (state.selectedLocation?.franchise_id !== franchiseId) {
					const nextLocation =
						state.locations.find(
							(l) => l.franchise_id === franchiseId && l.location_id !== 0,
						) ??
						state.locations.find((l) => l.franchise_id === franchiseId) ??
						null;
					set({ selectedLocation: nextLocation });
				}
			},

			enterLocation: (location: Location) => {
				set({
					selectedLocation: location,
					franchiseId: location.franchise_id,
					navScope: "location",
				});
			},

			exitToFranchise: () => {
				set({ navScope: "franchise" });
			},

			exitToAccount: () => {
				set({ navScope: "account" });
			},

			// Update a location's details
			updateLocation: async (
				updates: Partial<Location>,
				location: Location,
			) => {
				await updateLocation(updates, location);
				set((state) => ({
					locations: state.locations.map((l) =>
						l.location_id === location.location_id ? { ...l, ...updates } : l,
					),
				}));
			},

			createLocation: async (locationData: Partial<Location>) => {
				const data = await createLocation(locationData);

				set((state) => ({
					locations: [...state.locations, data],
				}));

				return data;
			},

			// Delete a location
			deleteLocation: async (locationId: number) => {
				await deleteLocation(locationId);

				set((state) => ({
					locations: state.locations.filter(
						(location) => location.location_id !== locationId,
					),
				}));
			},

			updateFranchise: async (
				originalFranchise: Franchise,
				updates: Partial<Franchise>,
			) => {
				const data = await updateFranchise(originalFranchise, updates);
				set((state) => ({
					franchises: state.franchises.map((entry) =>
						entry.franchise_id === originalFranchise.franchise_id
							? data
							: entry,
					),
				}));

				return data;
			},
		})),
		{
			name: "location",
			version: 3,
			migrate: (persistedState: any, version) => {
				const state = persistedState ?? {};
				if (version < 3) {
					return {
						...state,
						navScope: state.navScope ?? "franchise",
						franchiseId:
							state.franchiseId ?? state.selectedLocation?.franchise_id,
					};
				}
				return state;
			},
			storage: createJSONStorage(() => getStorage()),
			partialize: (state) => {
				return {
					selectedLocation: state.selectedLocation,
					franchises: state.franchises,
					locations: state.locations,
					userId: state.userId,
					franchiseId: state.franchiseId,
					navScope: state.navScope,
				};
			},
		},
	),
);

function getStorage() {
	// Check if we're in a browser environment (web)
	// Using globalThis avoids needing DOM types in tsconfig
	const global = globalThis as any;
	if (
		typeof global.window !== "undefined" &&
		typeof global.window.localStorage !== "undefined"
	) {
		// Web - use localStorage (zustand's default)
		return global.window.localStorage;
	}

	// Check if we're in React Native
	const isReactNative =
		global?.navigator?.product === "ReactNative" ||
		(typeof global?.document === "undefined" && typeof process === "undefined");

	if (isReactNative) {
		try {
			// React Native - use AsyncStorage
			return require("@react-native-async-storage/async-storage").default;
		} catch {
			// AsyncStorage not available, return undefined (no persistence)
			return undefined;
		}
	}

	// Node.js/server environment - no persistence
	return undefined;
}

export default useLocationStore;
export const useGetLocations = () => {
	return useLocationStore((state) => state.locations);
};
export const useGetSelectedLocation = () => {
	return useLocationStore((state) => state.selectedLocation);
};
export const useSetSelectedLocation = () => {
	return useLocationStore((state) => state.setSelectedLocation);
};
export const useNavScope = () => {
	return useLocationStore((state) => state.navScope);
};
