import { create } from "zustand";
import { Session, AuthChangeEvent, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Location } from "../interfaces";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface SessionState {
    user: User | null;
    locations: Location[];
    selectedLocation: Location;
    REDIRECT_URL: string;

    start: () => Promise<void>;
    signIn: () => Promise<void>;
    signOut: () => Promise<void>;
    clearLocalAuthState: () => Promise<void>;
    extractTokensFromUrl: (url: string) => { accessToken: string | null; refreshToken: string | null; };
    authStateChangeHandler: () => Promise<void>;

    fetchLocations: () => Promise<void>;

    getUser: () => User | null;
    getLocations: () => Location[];
    setSelectedLocation: (location: Location) => void;

    timeInitialized: Date;

    forceClose: boolean | null;
    fetchForceClose: () => Promise<void>;
    setForceClose: (value: boolean) => Promise<void>;

    getTimeInitialized: () => Date;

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

            timeInitialized: new Date(),

            forceClose: null,

            fetchForceClose: async () => {
                const { data, error } = await supabase
                    .from("locations")
                    .select("force_close")
                    .eq("location_id", get().selectedLocation.location_id);

                if (error) throw error;

                set({ forceClose: data[0].force_close });
            },

            setForceClose: async (value: boolean) => {
                const { data, error } = await supabase
                    .from("locations")
                    .update({ force_close: value })
                    .eq("location_id", get().selectedLocation.location_id);

                if (error) throw error;

                set({ forceClose: value });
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
                try {
                    const { data: { session } } = await supabase.auth.getSession();

                    if (session) {
                        const { error } = await supabase.auth.signOut();
                        if (error) {
                            console.warn("Error during signOut:", error.message);
                        }
                    } else {
                        // No active session; clear local tokens/state only
                        await supabase.auth.signOut({ scope: "local" });
                    }
                } catch (e) {
                    console.warn("Sign out error (ignored):", (e as Error).message);
                } finally {
                    await get().clearLocalAuthState();
                }
            },

            clearLocalAuthState: async () => {
                // Ensure any locally cached auth is wiped and app state reset
                try {
                    await supabase.auth.signOut({ scope: "local" });
                } catch { }

                try {
                    await AsyncStorage.removeItem("session");
                } catch { }

                set({
                    user: null,
                    locations: [],
                    selectedLocation: {
                        location_id: 0,
                        franchise_id: 0,
                        name: "",
                    },
                    forceClose: null,
                });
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

            fetchLocations: async () => {
                const userId = get().user?.id;
                if (!userId) {
                    set({ locations: [] });
                    return;
                }

                const { data, error } = await supabase
                    .from("locations")
                    .select("*")
                    .eq("user_id", userId);

                if (error) throw error;

                set({ locations: data });
            },

            getLocations: () => get().locations,

            setSelectedLocation: (location: Location) => { set({ selectedLocation: location }); console.log("selectedLocation", get().selectedLocation) },

            getTimeInitialized: () => get().timeInitialized,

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
export const useGetSelectedLocation = () => useSessionStore((state) => state.selectedLocation);
export const useFetchForceClose = () => useSessionStore((state) => state.fetchForceClose);
export const useGetTimeInitialized = () => useSessionStore((state) => state.getTimeInitialized);
export default useSessionStore;