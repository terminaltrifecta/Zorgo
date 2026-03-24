import { create } from "zustand";
import { Subscription, User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LogStore from "../../universal/store/LogStore";

import DeviceInfo from "react-native-device-info";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Alert, Platform } from "react-native";

import { API_BASE_URL } from "../../universal/constants";
import { DeviceRecord } from "../../universal/interfaces"

/* TODO list:
 * make sure this store is also suitable for web?
 *
 *
 */
interface SessionState {
	user: User | null;
	REDIRECT_URL: string;
	logLevel: number;

	start: (device?: DeviceRecord) => Promise<void>;
	signIn: () => Promise<void>;
	signOut: () => Promise<void>;
	clearLocalAuthState: () => Promise<void>;
	extractTokensFromUrl: (url: string) => {
		accessToken: string | null;
		refreshToken: string | null;
		code: string | null;
		error: string | null;
		errorDescription: string | null;
	};

	getUser: () => User | null;

	timeInitialized: Date;

	getTimeInitialized: () => Date;

	authenticateDevice: (device: DeviceRecord) => Promise<void>

	authSubscription: Subscription | null;
	authStateChangeHandler: () => void;
	cleanup: () => void;

	getAuthHeaders: () => Promise<Record<string, string>>;


}

export const useSessionStore = create<SessionState>()(
	persist(
		(set, get) => ({
			REDIRECT_URL: Linking.createURL("/"),
			user: null,
			deviceId: 0,
			timeInitialized: new Date(),
			logLevel: 2, // 1 for information, 2 for warnings, 3 for errors
			device: null,
			authSubscription: null,
			// init
			start: async (passedDevice?: DeviceRecord) => {
				const timestamp = new Date().toISOString();

				// uncomment this after we get device bs working
				// console.log("getting authenticated device. passed device:", passedDevice)
				//if (passedDevice) await get().authenticateDevice(passedDevice)


				// Checks for a session on initialization
				try {
					const { data, error } = await supabase.auth.getSession();

					if (error) {
						console.error(`[SessionStore] Session recovery failed at ${timestamp}:`, error.message);
						LogStore.getState().reportError(error);
						set({ user: null });
					} else {
						const user = data.session?.user ?? null;
						set({ user });

						if (user) {
							get().logLevel <= 1 &&
								console.log(
									`[SessionStore] Session recovered for ${user.email} at ${timestamp}`,
								);
						} else {
							console.warn(`[SessionStore] No active session found at ${timestamp}`);
							// attempt to log in thru device...

						}
					}
				} catch (error) {
					console.error(`[SessionStore] Unhandled error in getSession at ${timestamp}:`, error);
					if (error instanceof Error) LogStore.getState().reportError(error);
					set({ user: null });
				}

				// Listens to any changes in state
				get().authStateChangeHandler();
			},

			getAuthHeaders: async (): Promise<Record<string, string>> => {
				const { data: { session } } = await supabase.auth.getSession();
				const token = session?.access_token;
				if (!token) {
					throw new Error("No token found");
				}
				return {
					"Content-Type": "application/json",
					"Authorization": `Bearer ${token}`,
				};
			},

			authenticateDevice: async (device) => {
				const serialNumber = device.serial_number;

				if (!serialNumber) {
					console.error("[SessionStore] authenticateDevice: no serial number on device record");
					return;
				}

				get().logLevel <= 1 &&
					console.log(
						"[SessionStore] authenticateDevice: requesting credentials for serial:",
						serialNumber,
					);

				let body: { email?: string; password?: string; error?: string };

				try {
					const res = await fetch(`${API_BASE_URL}/credentials`, {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ serialNumber }),
					});

					body = await res.json();

					if (!res.ok) {
						console.error("[SessionStore] authenticateDevice: backend rejected request:", body);
						return;
					}
				} catch (err) {
					console.error("[SessionStore] authenticateDevice: fetch failed:", err);
					return;
				}

				const { email, password } = body;

				if (!email || !password) {
					console.error("[SessionStore] authenticateDevice: backend response missing credentials:", body);
					return;
				}

				const { data, error } = await supabase.auth.signInWithPassword({ email, password });

				if (error) {
					console.error("[SessionStore] authenticateDevice: signInWithPassword failed:", error.message);
					return;
				}

				get().logLevel <= 1 &&
					console.log(
						"[SessionStore] authenticateDevice: success for",
						data.user?.email,
					);
				set({ user: data.user });
			},

			// no dependencies
			getUser: () => get().user,

			// no dependencies
			signIn: async () => {
				const redirectUrl = get().REDIRECT_URL;
				const timestamp = new Date().toISOString();

				try {
					get().logLevel <= 1 &&
						console.log("[SIGN IN] redirectUrl:", redirectUrl);

					if (Platform.OS === "web") {
						const { error } = await supabase.auth.signInWithOAuth({
							provider: "google",
							options: {
								redirectTo: redirectUrl,
								queryParams: { prompt: "select_account" },
							},
						});

						if (error) throw new Error(error.message);
						return; // browser redirect completes the flow
					}

					const { data, error } = await supabase.auth.signInWithOAuth({
						provider: "google",
						options: {
							redirectTo: redirectUrl,
							skipBrowserRedirect: true,
							queryParams: { prompt: "select_account" },
						},
					});

					if (error || !data.url) {
						throw new Error(
							error?.message || "OAuth provider did not return a URL",
						);
					}

					const result = await WebBrowser.openAuthSessionAsync(
						data.url,
						redirectUrl,
					);

					WebBrowser.dismissBrowser();

					if (result.type !== "success") {
						if (result.type === "cancel") {
							throw new Error("Authentication was cancelled");
						}
						throw new Error("Authentication failed");
					}

					const {
						accessToken,
						refreshToken,
						code,
						error: oauthError,
						errorDescription,
					} = get().extractTokensFromUrl(result.url);

					if (oauthError) {
						throw new Error(
							errorDescription || oauthError || "OAuth returned an error",
						);
					}

					// Supabase OAuth often returns an auth code (PKCE flow) on native.
					if (code) {
						const { data: exchanged, error: exchangeError } =
							await supabase.auth.exchangeCodeForSession(code);

						if (exchangeError) throw new Error(exchangeError.message);

						const nextUser =
							(exchanged as any)?.user ?? (exchanged as any)?.session?.user ?? null;
						if (nextUser) set({ user: nextUser });
						return;
					}

					// Fallback for implicit flow where tokens are included directly.
					if (accessToken && refreshToken) {
						const { error: sessionError } = await supabase.auth.setSession({
							access_token: accessToken,
							refresh_token: refreshToken,
						});
						if (sessionError) throw new Error(sessionError.message);

						const {
							data: { user },
						} = await supabase.auth.getUser();
						set({ user: user ?? null });
						return;
					}

					throw new Error(
						"No auth code or tokens found in redirect URL. Check Supabase redirect URL configuration.",
					);
				} catch (err) {
					const message =
						err instanceof Error ? err.message : "Unknown sign-in error";
					console.error(`[SessionStore] signIn failed at ${timestamp}:`, err);
					LogStore.getState().reportError(
						err instanceof Error ? err : new Error(message),
					);
					Alert.alert("Sign in failed", message);
					throw err;
				}
			},

			// no dependencies
			signOut: async () => {
				try {
					const {
						data: { session },
					} = await supabase.auth.getSession();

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
					await AsyncStorage.removeItem("session-2");
				} catch { }

				set({
					user: null,
				});
			},

			// no dependencies
			extractTokensFromUrl: (url: string) => {
				const [withoutHash, hashFragment = ""] = url.split("#");
				const queryString = withoutHash.includes("?")
					? withoutHash.split("?").slice(1).join("?")
					: "";

				const hashParams = new URLSearchParams(hashFragment);
				const queryParams = new URLSearchParams(queryString);

				const getParam = (key: string) =>
					hashParams.get(key) ?? queryParams.get(key);

				return {
					accessToken: getParam("access_token"),
					refreshToken: getParam("refresh_token"),
					code: getParam("code"),
					error: getParam("error"),
					errorDescription: getParam("error_description"),
				};
			},

			authStateChangeHandler: () => {
				const existing = get().authSubscription;
				if (existing && typeof existing.unsubscribe === "function") {
					existing.unsubscribe();
				}

				const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
					const timestamp = new Date().toISOString();
					const userEmail = nextSession?.user?.email ?? "unknown";

					switch (event) {
						case "INITIAL_SESSION": {
							get().logLevel <= 1 &&
								console.log(
									`[SessionStore] INITIAL_SESSION at ${timestamp} - user: ${userEmail}`,
								);
							set({ user: nextSession?.user ?? null });
							break;
						}
						case "SIGNED_IN": {
							get().logLevel <= 1 &&
								console.log(
									`[SessionStore] SIGNED_IN at ${timestamp} - user: ${userEmail}`,
								);
							set({ user: nextSession?.user ?? null });
							break;
						}
						case "TOKEN_REFRESHED": {
							get().logLevel <= 1 &&
								console.log(
									`[SessionStore] TOKEN_REFRESHED at ${timestamp} - user: ${userEmail}`,
								);
							break;
						}
						case "USER_UPDATED": {
							get().logLevel <= 1 &&
								console.log(
									`[SessionStore] USER_UPDATED at ${timestamp} - user: ${userEmail}`,
								);
							set({ user: nextSession?.user ?? null });
							break;
						}
						case "SIGNED_OUT": {
							get().logLevel <= 2 &&
								console.warn(
									`[SessionStore] SIGNED_OUT at ${timestamp}`,
								);
							set({ user: null });
							break;
						}
						default: {
							get().logLevel <= 1 &&
								console.log(`[SessionStore] ${event} at ${timestamp}`);
							break;
						}
					}
				});

				set({ authSubscription: subscription });
			},

			cleanup: () => {
				get().authSubscription?.unsubscribe();
				set({ authSubscription: null });
			},

			// getter
			getTimeInitialized: () => get().timeInitialized,
		}),
		{
			name: "session-2",
			version: 1,
			migrate: (persistedState: any) => persistedState ?? {},
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				user: state.user,
				REDIRECT_URL: state.REDIRECT_URL,
				timeInitialized: state.timeInitialized,
				logLevel: state.logLevel,
			}),
		}
	)
);

export const useGetUser = () => useSessionStore((state) => state.user);
export const useSignIn = () => useSessionStore((state) => state.signIn);
export const useSignOut = () => useSessionStore((state) => state.signOut);
export const useGetTimeInitialized = () =>
	useSessionStore((state) => state.getTimeInitialized);
export default useSessionStore;