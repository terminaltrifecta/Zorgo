import { create } from "zustand";
import { User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import { Location } from "../interfaces";
import { devtools, persist, createJSONStorage } from "zustand/middleware";

interface LocationState {
	user: User | null;
	selectedLocation: Location | null;
	locations: Location[];
	franchiseId?: number;
	forceClose: boolean | null;

	setSelectedLocation: (location: Location) => void;
	setUser: (user: User) => Promise<number>;
	getLocations: () => Promise<Location[]>;
	fetchForceClose: () => Promise<void>;
	setForceClose: (value: boolean) => Promise<void>;
	setFranchiseId: (franchiseId: number) => void;
}

export const useLocationStore = create<LocationState>()(
	devtools((set, get) => ({
		selectedLocation: null,
		franchiseId: undefined,
		forceClose: null,
		locations: [],
		user: null,

		// requires locationId
		fetchForceClose: async () => {
			const { data, error } = await supabase
				.from("locations")
				.select("force_close")
				.eq("location_id", get().selectedLocation?.location_id);

			if (error) throw error;

			set({ forceClose: data as unknown as boolean });
		},

		// requires locationId
		setForceClose: async (value: boolean) => {
			const { data, error } = await supabase
				.from("locations")
				.update({ force_close: value })
				.eq("location_id", get().selectedLocation?.location_id);

			if (error) throw error;

			set({ forceClose: value });
		},

		setUser: async (user: User) => {
			// sets the user and gets associated franchise
			set({ user: user });
			const { data, error } = await supabase
				.from("locations")
				.select("franchise_id")
				.eq("user_id", user.id);
			if (error) throw error;
			if (!data) throw new Error("No franchise found for user");
			set({ franchiseId: data[0].franchise_id });
			return data[0].franchise_id;
		},

		getLocations: async () => {
			const userId = get().user?.id;
			const franchiseId = get().franchiseId;
			let result: Location[] = [];

			if (franchiseId) {
				// if on a website (no login)
				const { data, error } = await supabase
					.from("locations")
					.select("*")
					.eq("franchise_id", franchiseId);

				if (error) throw error;
				result = data;
			} else if (userId) {
				// they're logged in on an app
				const { data, error } = await supabase
					.from("locations")
					.select("*")
					.eq("user_id", userId);

				if (error) throw error;
				get().fetchForceClose();
				result = data;
			} else {
				// not on an app and not logged in
				// do nothing
			}

			set({ locations: result });
			return result;
		},

		setFranchiseId: (franchiseId: number) => set({ franchiseId: franchiseId }),

		// setter
		setSelectedLocation: (location: Location) => {
			set({ selectedLocation: location });
			get().setFranchiseId(location.franchise_id);
			console.log("selectedLocation", get().selectedLocation);
		},
	}))
);

export default useLocationStore;
