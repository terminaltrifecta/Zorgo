import { create } from "zustand";
import { User, SupabaseClient } from "@supabase/supabase-js";
import { supabase as universalSupabase } from "../utils/supabase";
import { Location } from "../interfaces";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import { AuthStore } from "./AuthStore";

interface LocationState {
	user: User | null;
	selectedLocation: Location | null;
	locations: Location[];
	franchiseId?: number;
	forceClose: boolean | null;
	supabaseClient: SupabaseClient;

	fetchLocations: () => Promise<Location[]>;

	setSupabaseClient: (client: SupabaseClient) => void;
	initialize: (franchiseId?: number) => Promise<void>;
	setSelectedLocation: (location: Location) => void;
	fetchForceClose: () => Promise<void>;
	setForceClose: (value: boolean) => Promise<void>;
	setFranchiseId: (franchiseId: number) => void;
	updateLocation: (locationId: number, updates: Partial<Location>) => Promise<void>;
	getLocationsByFranchise: (franchiseId: number) => Promise<Location[]>;
	getLocationsByUser: () => Promise<Location[]>;
	createLocation: (franchiseId: number, locationData: Partial<Location>) => Promise<Location>;
	deleteLocation: (locationId: number) => Promise<void>;
}

export const useLocationStore = create<LocationState>()(
	persist(
		devtools((set, get) => ({
			selectedLocation: null,
			franchiseId: 1,
			forceClose: null,
			locations: [],
			user: null,
			supabaseClient: universalSupabase,

			setSupabaseClient: (client: SupabaseClient) => {
				set({ supabaseClient: client });
			},

			initialize: async (franchiseId?: number) => {
				set({ franchiseId });
				await get().fetchLocations();

			},

			fetchLocations: async () => {
				const client = get().supabaseClient;
				const { data: userData, error: userError } = await client.auth.getUser();
				const franchiseId = get().franchiseId;

				if (userData && !userError) {
					set({ user: userData.user });
					const locations = await get().getLocationsByUser();
					set({ locations });
					return locations;
				}
				else if (franchiseId) {
					const locations = await get().getLocationsByFranchise(franchiseId);
					set({ locations });
					return locations;
				}
				else {
					set({ user: null });
				}
				return [];

			},

			// requires locationId
			fetchForceClose: async () => {
				const client = get().supabaseClient;
				const { data, error } = await client
					.from("locations")
					.select("force_close")
					.eq("location_id", get().selectedLocation?.location_id);

				if (error) throw error;

				set({ forceClose: data as unknown as boolean });
			},

			// requires locationId
			setForceClose: async (value: boolean) => {
				const client = get().supabaseClient;
				const { data, error } = await client
					.from("locations")
					.update({ force_close: value })
					.eq("location_id", get().selectedLocation?.location_id);

				if (error) throw error;

				set({ forceClose: value });
			},

			getLocationsByUser: async () => {
				const client = get().supabaseClient;
				const userId = get().user?.id;
				// logged in flow
				const { data, error } = await client
					.from("locations")
					.select("*")
					.eq("user_id", userId);

				if (error) throw error;
				return data;
			},

			setFranchiseId: (franchiseId: number) =>
				set({ franchiseId: franchiseId }),

			// setter
			setSelectedLocation: (location: Location) => {
				set({ selectedLocation: location });
				get().setFranchiseId(location.franchise_id);
				console.log("selectedLocation", get().selectedLocation);
			},

			// Update a location's details
			updateLocation: async (locationId: number, updates: Partial<Location>) => {
				const client = get().supabaseClient;

				// Remove location_name if present (public schema uses 'name')
				const { location_name, ...cleanUpdates } = updates as any;
				if (location_name && !cleanUpdates.name) {
					cleanUpdates.name = location_name;
				}

				const { data, error } = await client
					.from("locations")
					.update(cleanUpdates)
					.eq("location_id", locationId)
					.select()
					.single();

				if (error) {
					console.error("Error updating location:", error.message, error.code);
					throw new Error(error.message || "Failed to update location");
				}

				// Update local state
				const locations = get().locations.map((loc) =>
					loc.location_id === locationId ? { ...loc, ...data } : loc
				);
				set({ locations });

				// Update selected location if it's the one being updated
				const selectedLocation = get().selectedLocation;
				if (selectedLocation?.location_id === locationId) {
					set({ selectedLocation: { ...selectedLocation, ...data } });
				}

				return data;
			},

			// Get locations by franchise ID
			getLocationsByFranchise: async (franchiseId: number) => {
				const client = get().supabaseClient;

				const { data, error } = await client
					.from("locations")
					.select("*")
					.eq("franchise_id", franchiseId);

				if (error) throw error;

				set({ locations: data });
				return data;
			},

			createLocation: async (franchiseId: number, locationData: Partial<Location>) => {
				const client = get().supabaseClient;
				let userId = get().user?.id;
				if (!userId) {
					const { data: userData, error: userError } = await client.auth.getUser();
					if (userError || !userData.user) throw new Error("Cannot create location without authenticated user");
					userId = userData.user.id;
					set({ user: userData.user });
				}
				const { data, error } = await client.from("locations").insert({ franchise_id: franchiseId, user_id: userId, name: locationData.name || "New Location", ...locationData }).select().single();
				if (error) {
					console.error("Error creating location:", error.message, error.code);
					throw new Error(error.message || "Failed to create location");
				}
				set({ locations: [...get().locations, data] });
				return data;
			},

			// Delete a location
			deleteLocation: async (locationId: number) => {
				const client = get().supabaseClient;

				// Ensure user is initialized (for RLS to work)
				const { data: { user } } = await client.auth.getUser();
				if (!user) {
					throw new Error("Cannot delete location without an authenticated user.");
				}

				const { data, error } = await client
					.from("locations")
					.delete()
					.eq("location_id", locationId)
					.select(); // Select the deleted rows to confirm deletion

				if (error) {
					console.error("Error deleting location:", error.message);
					// This will catch DB errors, network issues, etc.
					throw new Error("An error occurred while trying to delete the location.");
				}

				// If RLS prevents deletion, `data` will be an empty array.
				if (!data || data.length === 0) {
					console.warn(`Deletion blocked for location ${locationId}, likely due to RLS policy.`);
					throw new Error("You do not have permission to delete this location, or it does not exist.");
				}

				// Remove from local state
				const locations = get().locations.filter(
					(loc) => loc.location_id !== locationId
				);
				set({ locations });

				// Clear selected location if it was deleted
				const selectedLocation = get().selectedLocation;
				if (selectedLocation?.location_id === locationId) {
					set({ selectedLocation: null });
				}

				console.log(`Successfully deleted location ${locationId}`);
			},
		})),
		{
			name: "location",
			storage: createJSONStorage(() => getStorage()),
			partialize: (state) => {
				return {
					selectedLocation: state.selectedLocation,
					locations: state.locations,
					user: state.user,
					franchiseId: state.franchiseId,
					forceClose: state.forceClose,
				};
			},
		}
	)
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
	} else {
		// React Native - use AsyncStorage
		return require("@react-native-async-storage/async-storage").default;
	}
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
export const useFetchLocations = () => {
	return useLocationStore((state) => state.fetchLocations());
};
export const useInitialize = () => {
	return useLocationStore.getState().initialize();
};
