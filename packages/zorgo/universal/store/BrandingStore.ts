import { create } from "zustand";
import { supabase } from "../utils/supabase";
import { FranchiseBranding } from "../interfaces";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import useLocationStore from "./LocationStore";
import Color from "color";
import { getStorage, isWebBrowser } from "../utils/misc";

const logLevel = 2; // 1 for information, 2 for warnings, 3 for errors

const BRANDING_ASSETS_BUCKET = "branding-assets";
const LOGO_SIGNED_URL_TTL_SEC = 60 * 60;

// Black on light bases, white on dark ones. Same rule for defaults and fetched
// rows so a default can never render unreadable text.
const foregroundFor = (base: string) =>
	Color(base).isLight() ? "#000000" : "#FFFFFF";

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
				primary: "#9943E9",
				accent: "#6636BF",
				backgroundBase: "#EBEBEB",
				fontFamily: "Inter",
				foreground: foregroundFor("#EBEBEB"),
				primaryForeground: foregroundFor("#9943E9"),
				accentForeground: foregroundFor("#6636BF"),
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

				set({
					branding: {
						...data,
						primaryForeground: foregroundFor(data.primary),
						accentForeground: foregroundFor(data.accent),
						foreground: foregroundFor(data.backgroundBase),
					}
				});
			},
		})),
		{
			name: "branding",
			storage: createJSONStorage(() => getStorage()),
			// web apps rehydrate explicitly after mount to avoid SSR hydration mismatches
			skipHydration: isWebBrowser,
			partialize: (state) => ({ branding: state.branding }),
		},
	)
);

export default useBrandingStore;