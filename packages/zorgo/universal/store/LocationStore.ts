import { create } from "zustand";
import { supabase } from "../utils/supabase";
import { Franchise, Location, LocationData } from "../interfaces";
import { isLocationClosedByWeeklySchedule } from "../utils/locationOrderingAvailability";
import {
	devtools,
	persist,
	createJSONStorage,
	subscribeWithSelector,
} from "zustand/middleware";
import {
	createLocation,
	deleteLocation,
	getLocationDataByFranchiseId,
	getLocationDataByUserId,
	updateLocation,
	updateFranchise,
} from "../utils/locationUtils";
import { decodeJwtPayload } from "../utils/authUtils";
import { getStorage, isWebBrowser } from "../utils/misc";
import { apiFetch } from "../utils/api";

// Runtime switches a device token may flip via the backend PATCH route.
// Anything else (name, hours, address) still writes to Supabase directly.
const BACKEND_LOCATION_KEYS = new Set<keyof Location>(["force_close", "delivery_paused"]);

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

	// seed franchises+locations from a prebuilt/fetched snapshot (e.g. SSR
	// hydration) before initialize() overwrites with live data.
	hydrate: (data: LocationData) => void;

	initialize: ({
		userId,
		token,
		locationId,
	}: {
		userId?: string;
		token?: string;
		locationId?: number;
	}) => Promise<void>;

	setSelectedLocation: (location: Location) => void;
	setFranchiseId: (franchiseId: number) => void;

	enterFranchise: (franchiseId: number) => void;
	enterLocation: (location: Location) => void;
	exitToFranchise: () => void;
	exitToAccount: () => void;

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
	subscribeWithSelector(
		persist(
			devtools((set, get) => ({
				selectedLocation: null,
				franchises: [],
				locations: [],
				userId: null,
				navScope: "franchise",

				initialize: async ({
					userId,
					token,
					locationId,
				}: {
					userId?: string;
					token?: string;
					locationId?: number;
				}) => {
					if (userId) {
						set({ userId });
					}

					if (locationId) {

						const { data: location } = await supabase
							.from("locations")
							.select("*")
							.eq("location_id", locationId)
							.throwOnError()
							.single();

						const { data: franchise } = await supabase
							.from("franchises")
							.select("*")
							.eq("franchise_id", location.franchise_id)
							.throwOnError()
							.single();

						set({
							selectedLocation: location as Location,
							franchiseId: location.franchise_id,
							locations: [location as Location],
							franchises: [franchise as Franchise],
						});

						return;

					} else if (token) {
						// Decode JWT payload (base64) to extract franchise_id — no sig verification needed client-side
						const payload = decodeJwtPayload(token);
						const franchiseId = payload.franchise_ids?.[0];
						const { locations, franchises } = await getLocationDataByFranchiseId(franchiseId);
						const persisted = get().selectedLocation;
						const selectedLocation = persisted
							? locations.find((l) => l.location_id === persisted.location_id) ?? null
							: null;
						set({ locations, franchises, franchiseId, selectedLocation });
						return;
					} else if (userId) {
						const { locations, franchises } =
							await getLocationDataByUserId(userId);
						set({ locations, franchises });
					}

					const availableLocations = get().locations;
					const defaultLocation = availableLocations[0];
					set({
						selectedLocation: defaultLocation,
						...(defaultLocation && { franchiseId: defaultLocation.franchise_id }),
					});
				},

				hydrate: ({ franchises, locations }: LocationData) =>
					set(
						{ franchises: franchises ?? [], locations: locations ?? [] },
						false,
						"hydrate",
					),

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

				// Update a location's details. Runtime-switch-only updates (force_close,
				// delivery_paused) route through the backend; anything else keeps writing
				// directly to Supabase.
				// ponytail: dual path until zorgo_site location edits move to the backend
				updateLocation: async (
					updates: Partial<Location>,
					location: Location,
				) => {
					const keys = Object.keys(updates) as (keyof Location)[];
					const viaBackend = keys.length > 0 && keys.every((k) => BACKEND_LOCATION_KEYS.has(k));

					if (viaBackend) {
						const response = await apiFetch(`/locations/${location.location_id}`, {
							method: "PATCH",
							body: JSON.stringify(updates),
						});
						const data = await response.json();
						if (!response.ok) {
							throw new Error(data.error || `Server error: ${response.status}`);
						}
					} else {
						await updateLocation(updates, location);
					}

					set((state) => ({
						locations: state.locations.map((l) =>
							l.location_id === location.location_id ? { ...l, ...updates } : l,
						),
						selectedLocation:
							state.selectedLocation?.location_id === location.location_id
								? { ...state.selectedLocation, ...updates }
								: state.selectedLocation,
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
				// web apps rehydrate explicitly after mount to avoid SSR hydration mismatches
				skipHydration: isWebBrowser,
				partialize: (state) => {
					return {
						userId: state.userId,
						franchiseId: state.franchiseId,
						navScope: state.navScope,
					};
				},
			},
		),
	),
);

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
