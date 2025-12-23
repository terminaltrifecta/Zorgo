import { create } from "zustand";
import { User, SupabaseClient } from "@supabase/supabase-js";
import { supabase as universalSupabase } from "../utils/supabase";
import { Location } from "../interfaces";
import { devtools, persist, createJSONStorage } from "zustand/middleware";

interface LocationState {
	user: User | null;
	selectedLocation: Location | null;
	locations: Location[];
	franchiseId?: number;
	forceClose: boolean | null;
	supabaseClient: SupabaseClient;

	setSupabaseClient: (client: SupabaseClient) => void;
	initialize: () => Promise<void>;
	setSelectedLocation: (location: Location) => void;
	getLocations: () => Promise<Location[]>;
	fetchForceClose: () => Promise<void>;
	setForceClose: (value: boolean) => Promise<void>;
	setFranchiseId: (franchiseId: number) => void;
}

export const useLocationStore = create<LocationState>()(
	persist(
		devtools((set, get) => ({
			selectedLocation: null,
			franchiseId: undefined,
			forceClose: null,
			locations: [],
			user: null,
			supabaseClient: universalSupabase,

			setSupabaseClient: (client: SupabaseClient) => {
				set({ supabaseClient: client });
			},

			initialize: async () => {
				const client = get().supabaseClient;
				const { data, error } = await client.auth.getUser();

				if (error || !data.user) {
					set({ user: null });
					throw error ?? new Error("No authenticated user");
				}

				// now user is available
				set({ user: data.user });

				await get().getLocations();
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

			// requires user
			getLocations: async () => {
				const client = get().supabaseClient;
				const userId = get().user?.id;

				// logged in user through some app
				if (!userId) {
					throw new Error("Cannot fetch locations if no user is logged in");
				}

				const { data, error } = await client
					.from("locations")
					.select("*")
					.eq("user_id", userId);

				if (error) throw error;

				set({ locations: data });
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
	return useLocationStore((state) => state.getLocations());
};
export const useInitialize = () => {
	return useLocationStore.getState().initialize();
};
