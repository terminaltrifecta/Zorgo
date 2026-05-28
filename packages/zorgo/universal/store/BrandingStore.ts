import { create } from "zustand";
import { supabase } from "../utils/supabase";
import { FranchiseBranding } from "../interfaces";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import useLocationStore from "./LocationStore";
import Color from "color";

const logLevel = 2; // 1 for information, 2 for warnings, 3 for errors

const BRANDING_ASSETS_BUCKET = "branding-assets";
const LOGO_SIGNED_URL_TTL_SEC = 60 * 60;

interface BrandingState {
	branding: FranchiseBranding;
	logoUrl: string | null;

	initialize: () => Promise<void>;
	fetchFranchiseLogoUrl: (franchiseId: number) => Promise<string | null>;
}

const useBrandingStore = create<BrandingState>()(
	persist(
		devtools((set, get) => ({
			branding: {
				design_id: 0,
				franchise_id: 0,
				primary_color: "#9943E9",
				accent_color: "#6636BF",
				background_color: "#EBEBEB",
				background_text: "#000000",
				primary_text: "#000000",
				accent_text: "#000000",
			},
			logoUrl: null,

			fetchFranchiseLogoUrl: async (
				franchiseId: number,
			): Promise<string | null> => {
				const paths = [
					`franchises/${franchiseId}/logo.png`,
					`franchises/${franchiseId}/logo.jpg`,
				];

				for (const path of paths) {
					const { data, error } = await supabase.storage
						.from(BRANDING_ASSETS_BUCKET)
						.createSignedUrl(path, LOGO_SIGNED_URL_TTL_SEC);

					if (!error && data?.signedUrl) {
						set({ logoUrl: data.signedUrl });
						console.log("logoUrl", data.signedUrl);
						return data.signedUrl;
					}
					console.log("error", error);
				}

				set({ logoUrl: null });
				return null;
			},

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

				const primary_text = Color(data.primary_color).isLight() ? "#000000" : "#FFFFFF";
				const accent_text = Color(data.accent_color).isLight() ? "#000000" : "#FFFFFF";
				const background_text = Color(data.background_color).isLight() ? "#000000" : "#FFFFFF";

				set({
					branding: {
						...data,
						primary_text: primary_text,
						accent_text: accent_text,
						background_text: background_text,
					}
				});
			},
		})),
		{
			name: "branding",
			storage: createJSONStorage(() => getStorage()),
			partialize: (state) => ({ branding: state.branding }),
		},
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

export default useBrandingStore;