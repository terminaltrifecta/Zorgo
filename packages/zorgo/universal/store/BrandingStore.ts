import { create } from "zustand";
import { supabase } from "../utils/supabase";
import { FranchiseBranding } from "../interfaces";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import useLocationStore from "./LocationStore";
import Color from "color";

const logLevel = 2; // 1 for information, 2 for warnings, 3 for errors

interface BrandingState {
    branding: FranchiseBranding;

    initialize: () => Promise<void>;
}

const useBrandingStore = create<BrandingState>()(
    persist(
        devtools((set, get) => ({
            branding: {
                design_id: 0,
                franchise_id: 0,
                primary_color: "#BEBEBE",
                accent_color: "#6636BF",
                background_color: "#EBEBEB",
                background_text: "#000000",
                primary_text: "#32323C",
                accent_text: "#000000",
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
                            error,
                        );
                    return;
                }

                if (!data) {
                    logLevel <= 3 &&
                        console.error(
                            "[BRANDING STORE] No franchise branding found for franchise:",
                            franchiseId,
                        );
                    return;
                }

                logLevel <= 1 &&
                    console.log(
                        "[BRANDING STORE] Fetched franchise branding:",
                        data,
                    );

                const primary_text = Color(data.primary_color).isLight()
                    ? "#000000"
                    : "#FFFFFF";
                const accent_text = Color(data.accent_color).isLight()
                    ? "#000000"
                    : "#FFFFFF";
                const background_text = Color(data.background_color).isLight()
                    ? "#000000"
                    : "#FFFFFF";

                set({
                    branding: {
                        ...data,
                        primary_text: primary_text,
                        accent_text: accent_text,
                        background_text: background_text,
                    },
                });
            },
        })),
        { name: "branding", storage: createJSONStorage(() => getStorage()) },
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
        (typeof global?.document === "undefined" &&
            typeof process === "undefined");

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
