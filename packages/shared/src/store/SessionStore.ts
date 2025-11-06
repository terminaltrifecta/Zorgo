import { create } from "zustand";
import { Session, AuthChangeEvent, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Location } from "../interfaces";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from 'expo-linking';
import DeviceInfo from 'react-native-device-info';


/* TODO list:
 * make sure this store is also suitable for web?
 * 
 * 
 */
interface SessionState {
    user: User | null;
    locations: Location[];
    selectedLocation: Location;
    REDIRECT_URL: string;
    deviceId: number;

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

    fetchDeviceId: () => Promise<void>;
    getDeviceId: () => number;
    setDeviceId: (deviceId: number) => void;

    timeInitialized: Date;

    forceClose: boolean | null;
    fetchForceClose: () => Promise<void>;
    setForceClose: (value: boolean) => Promise<void>;

    getTimeInitialized: () => Date;

}


export const useSessionStore = create<SessionState>()(
    persist(
        (set, get) => ({
            REDIRECT_URL: Linking.createURL('/'),
            user: null,
            deviceId: 0,
            locations: [],
            selectedLocation: {
                location_id: 0,
                franchise_id: 0,
                name: "",
            },
            timeInitialized: new Date(),
            forceClose: null,

            // init
            start: async () => {
                get().authStateChangeHandler();
            },

            // requires locationId
            fetchForceClose: async () => {
                const { data, error } = await supabase
                    .from("locations")
                    .select("force_close")
                    .eq("location_id", get().selectedLocation.location_id);

                if (error) throw error;

                set({ forceClose: data as unknown as boolean });
            },

            // requires locationId
            setForceClose: async (value: boolean) => {
                const { data, error } = await supabase
                    .from("locations")
                    .update({ force_close: value })
                    .eq("location_id", get().selectedLocation.location_id);

                if (error) throw error;

                set({ forceClose: value });
            },

            // requires locationId
            fetchDeviceId: async () => {
                const rawDeviceId = await DeviceInfo.getAndroidId();

                const paddedId = rawDeviceId.padEnd(32, '0');
                const internalDeviceId = `${paddedId.slice(0, 8)}-${paddedId.slice(8, 12)}-${paddedId.slice(12, 16)}-${paddedId.slice(16, 20)}-${paddedId.slice(20, 32)}`;

                const deviceType = (() => {
                    switch (Linking.createURL('/')) {
                        case "zorgokds://":
                            return 1;
                        case "zorgopos://":
                            return 2
                        case "zorgokiosk://":
                            return 3;
                        default:
                            return 2;
                    }
                })();

                try {
                    // first compare if info is already in database based on location and internal device id
                    const { data: dbDeviceId, error: dbDeviceError } = await supabase
                        .from("devices")
                        .select("*")
                        .eq("location_id", get().selectedLocation.location_id)
                        .eq("internal_id", internalDeviceId)
                        .single();

                    if (dbDeviceError && dbDeviceError.code !== 'PGRST116') {
                        // PGRST116 is "no rows returned" - not an error for our use case
                        console.error("Error fetching device:", dbDeviceError);
                        throw dbDeviceError;
                    }

                    if (dbDeviceId) {
                        set({ deviceId: dbDeviceId.device_id });
                        return;
                    } else {
                        // device id isnt in the database
                        const { data: newDbDeviceId, error: newDeviceError } = await supabase
                            .from("devices")
                            .insert({
                                device_type: deviceType, // add dynamic linking; right now schema mismatch zorgopos:// vs zorgo_pos://
                                location_id: get().selectedLocation.location_id,
                                internal_id: internalDeviceId,
                                active: true,
                            })
                            .select("device_id")
                            .single();

                        console.log("inserted data to devices table", newDbDeviceId);
                        console.log("deviceType", deviceType);
                        console.log("internalDeviceId", internalDeviceId);
                        console.log("selectedLocation", get().selectedLocation);

                        if (newDeviceError) throw newDeviceError;
                        set({ deviceId: newDbDeviceId.device_id });
                        return;
                    }
                } catch (error) {
                    console.error("fetchDeviceId error:", error);
                    // Set a default device_id of 0 to allow the app to continue
                    set({ deviceId: 0 });
                }
            },

            // no dependencies
            getUser: () => get().user,

            // no dependencies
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

            // no dependencies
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

            // no dependencies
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

            // no dependencies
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

            // no dependencies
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

            // requires user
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
                else {
                    get().fetchForceClose();
                    get().fetchDeviceId();
                }

                set({ locations: data });
            },

            // getter
            getLocations: () => get().locations,

            // setter
            setSelectedLocation: (location: Location) => { set({ selectedLocation: location }); console.log("selectedLocation", get().selectedLocation) },

            // getter
            getTimeInitialized: () => get().timeInitialized,


            // getter
            getDeviceId: () => get().deviceId,

            // setter
            setDeviceId: (deviceId: number) => set({ deviceId: deviceId }),

        }), {
        name: "session",
        storage: createJSONStorage(() => AsyncStorage
        ),
        partialize: (state) => {
            return {
                selectedLocation: state.selectedLocation,
                deviceId: state.deviceId,
            };
        },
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