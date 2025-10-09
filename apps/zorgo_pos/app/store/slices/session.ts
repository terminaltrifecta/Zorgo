import { expoGoGoogleClientId } from "@/app/config/constants";
import { create } from "zustand";
import { Session, User, AuthChangeEvent } from "@supabase/supabase-js";
import * as authFunctions from "@/app/utils/supabase/auth";
import { supabase } from "../../lib/supabase";
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Location } from "../../config/interfaces";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
// Types
interface SessionState {
    user: User | null;
    // TEMP LOCATIONS
    locations: Location[];
    selectedLocation: Location;
    REDIRECT_URL: string;

    start: () => Promise<void>;
    signIn: () => Promise<void>;
    signOut: () => Promise<void>;
    extractTokensFromUrl: (url: string) => { accessToken: string | null; refreshToken: string | null; };
    authStateChangeHandler: () => Promise<void>;

    fetchLocations: () => Promise<void>;

    getUser: () => User | null;
    getLocations: () => Location[];
    setSelectedLocation: (location: Location) => void;

}



export const useSessionStore = create<SessionState>()(
    persist(
        (set, get) => ({
            REDIRECT_URL: Platform.OS === "web" ? "http://localhost:8081/" : "zorgopos://",
            user: null,
            locations: [],
            selectedLocation: {
                location_id: 0,
                franchise_id: 0,
                name: "",
            },
            getUser: () => get().user,

            start: async () => {
                get().authStateChangeHandler();
            },

            signIn: async () => {
                const redirectUrl = get().REDIRECT_URL;

                if (Platform.OS === "web") {
                    const { error } = await supabase.auth.signInWithOAuth({
                        provider: "google",
                        options: {
                            redirectTo: redirectUrl,
                            queryParams: {
                                prompt: "select_account",
                            },
                        },
                    });

                    if (error) {
                        throw new Error(error.message);
                    }

                    // For web, the redirect will handle the rest
                    return;
                } else {
                    const { data, error } = await supabase.auth.signInWithOAuth({
                        provider: "google",
                        options: {
                            redirectTo: redirectUrl,
                            skipBrowserRedirect: true,
                            queryParams: {
                                prompt: "select_account",
                            },
                        },
                    });

                    if (error || !data.url) {
                        throw new Error(error?.message || "OAuth provider did not return a URL");
                    }

                    const result = await WebBrowser.openAuthSessionAsync(
                        data.url,
                        redirectUrl
                    );

                    WebBrowser.dismissBrowser();

                    if (result.type === "success") {
                        const { accessToken, refreshToken } = get().extractTokensFromUrl(result.url);

                        if (!accessToken || !refreshToken) {
                            throw new Error("Tokens not found in redirect URL");
                        }

                        // Set session with extracted tokens
                        const { error: sessionError } = await supabase.auth.setSession({
                            access_token: accessToken,
                            refresh_token: refreshToken,
                        });

                        if (sessionError) {
                            throw new Error(sessionError.message);
                        }
                    } else if (result.type === "cancel") {
                        throw new Error("Authentication was cancelled");
                    } else {
                        throw new Error("Authentication failed");
                    }
                }
            },

            signOut: async () => {
                const { error } = await supabase.auth.signOut();

                if (error) {
                    throw new Error(error.message);
                }

            },

            extractTokensFromUrl: (url: string) => {
                const parsedUrl = new URL(url);
                let params = new URLSearchParams(parsedUrl.hash.slice(1));

                if (!params.get("access_token")) {
                    params = new URLSearchParams(parsedUrl.search);
                }

                return {
                    accessToken: params.get("access_token"),
                    refreshToken: params.get("refresh_token"),
                };
            },

            authStateChangeHandler: async () => {
                const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
                    switch (event) {
                        case "INITIAL_SESSION": {
                            set({ user: nextSession?.user ?? null });
                            get().fetchLocations();
                            break;
                        }
                        case "SIGNED_IN": {
                            set({ user: nextSession?.user ?? null });
                            get().fetchLocations();
                            break;
                        }
                        case "TOKEN_REFRESHED": {
                            get().fetchLocations();
                            break;
                        }
                        case "USER_UPDATED": {
                            set({ user: nextSession?.user ?? null });
                            get().fetchLocations();
                            break;
                        }
                        case "SIGNED_OUT": {
                            set({ user: null });
                            set({ locations: [] });
                            break;
                        }
                        default: {
                            set({ locations: [] });
                            break;
                        }
                    }
                });
            },

            // TEMP

            fetchLocations: async () => {
                const { data, error } = await supabase
                    .from("locations")
                    .select("*")
                    .eq("user_id", get().user?.id);

                if (error) throw error;

                set({ locations: data });
            },

            getLocations: () => get().locations,

            setSelectedLocation: (location: Location) => { set({ selectedLocation: location }); console.log("selectedLocation", get().selectedLocation) },

            getSelectedLocation: () => get().selectedLocation,

        }), {
        name: "session",
        storage: createJSONStorage(() => AsyncStorage
        ),
    }),
);

export const useGetUser = () => useSessionStore((state) => state.user);
export const useSignIn = () => useSessionStore((state) => state.signIn);
export const useSignOut = () => useSessionStore((state) => state.signOut);
export const useGetLocations = () => useSessionStore((state) => state.locations);
export const useFetchLocations = () => useSessionStore((state) => state.fetchLocations);
export const useSelectedLocation = () => useSessionStore((state) => state.selectedLocation);
export const useSetSelectedLocation = () => useSessionStore((state) => state.setSelectedLocation);
export default useSessionStore;