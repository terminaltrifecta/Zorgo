import { create } from "zustand";
import { supabase } from "../utils/supabase";
import { FranchiseBranding } from "../interfaces";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import useLocationStore from "./LocationStore";

const logLevel = 1; // 1 for information, 2 for warnings, 3 for errors

interface BrandingState {
	branding?: FranchiseBranding;

	initialize: () => Promise<void>;
}

export const useBrandingStore = create<BrandingState>()(
	persist(
		devtools((set, get) => ({
			initialize: async () => {
				const franchiseId = useLocationStore.getState().franchiseId;

				const { data, error } = await supabase
					.from("franchise_branding")
					.select("*")
					.eq("franchise_id", franchiseId)
					.single();

				if (error) {
					logLevel <= 3 &&
						console.error(
							"[BRANDING STORE] Error fetching franchise branding:",
							error
						);
					return;
				}

				if (!data) {
					logLevel <= 3 &&
						console.error(
							"[BRANDING STORE] No franchise branding found for franchise:",
							franchiseId
						);
					return;
				}

				logLevel <= 1 &&
					console.log("[BRANDING STORE] Fetched franchise branding:", data);

				set({ branding: data as FranchiseBranding });
			},
		})),
		{ name: "branding", storage: createJSONStorage(() => getStorage()) }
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
export const useFetchLocations = () => {
	return useLocationStore((state) => state.fetchLocations());
};
export const useInitialize = () => {
	return useLocationStore.getState().initialize();
};
