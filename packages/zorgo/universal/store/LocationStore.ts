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

  initialize: () => Promise<void>;
  setSelectedLocation: (location: Location) => void;
  getLocations: () => Promise<Location[]>;
  fetchForceClose: () => Promise<void>;
  setForceClose: (value: boolean) => Promise<void>;
  setFranchiseId: (franchiseId: number) => void;
}

export const useLocationStore = create<LocationState>()(
  devtools((set, get) => ({
    selectedLocation: null,
    franchiseId: 1,
    forceClose: null,
    locations: [],
    user: null,

    initialize: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (data.user) {
        set({ user: data.user });
      } else {
        set({ user: null });
      }
      await get().getLocations();
    },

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

    // requires user
    getLocations: async () => {
      const userId = get().user?.id;
      const franchiseId = get().franchiseId;
      let result: Location[] = [];

      // logged in user through some app
      /* if (userId) {
        console.log("userId flow", userId);
        // they're logged in on an app
        const { data, error } = await supabase
          .from("locations")
          .select("*")
          .eq("user_id", userId);

        if (error) throw error;
        result = data;

        result = [
          {
            name: "All Locations",
            location_id: 0,
            franchise_id: data[0]!.franchise_id,
            force_close: false,
          } as Location,
          ...result,
        ];
      } else { */
      const { data, error } = await supabase
        .from("locations")
        .select("*")
        .eq("franchise_id", franchiseId);

      if (error) throw error;
      result = data;
      /* } */
      // default to first of the locations
      set({ selectedLocation: result[0]! as Location });
      get().fetchForceClose();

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
