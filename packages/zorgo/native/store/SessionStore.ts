import { create } from "zustand";
import { Subscription, User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import LogStore from "../../universal/store/LogStore";
import { trackPosTelemetry } from "../../universal/utils/trackPosTelemetry";

import { API_BASE_URL } from "../../universal/constants";
import { DeviceRecord } from "../../universal/interfaces"

function generateSessionId(): string {
	const hex = () => Math.random().toString(16).slice(2);
	return `ses_${hex()}${hex()}`;
}

interface SessionState {
	user: User | null;
	sessionId: string;
	logLevel: number;

	start: (device?: DeviceRecord) => Promise<void>;
	signIn: () => Promise<void>;
	signOut: () => Promise<void>;
	clearLocalAuthState: () => Promise<void>;
	extractTokensFromUrl: (url: string) => {
		accessToken: string | null;
		refreshToken: string | null;
	};

	getUser: () => User | null;

	timeInitialized: Date;

	getTimeInitialized: () => Date;

	authenticateDevice: (device: DeviceRecord) => Promise<void>

	authSubscription: Subscription | null;
	authStateChangeHandler: () => void;
	cleanup: () => void;

	getAuthHeaders: () => Promise<Record<string, string>>;

	resetSession: () => void;
}

export const useSessionStore = create<SessionState>()(
	persist(
		(set, get) => ({
			user: null,
			sessionId: generateSessionId(),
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
						LogStore.getState().error("[Session] Recovery failed: " + error.message);
						set({ user: null });
					} else {
						const user = data.session?.user ?? null;
						set({ user });

						if (user) {
							console.log(`[SessionStore] Session recovered for ${user.email} at ${timestamp}`);
							LogStore.getState().info("[Session] Recovered: " + user.email);
							trackPosTelemetry("session", "recovered", undefined, {
								user_id: user.id,
							});
						} else {
							console.warn(`[SessionStore] No active session found at ${timestamp}`);
							LogStore.getState().warn("[Session] No active session");
							trackPosTelemetry("session", "no_active_session");
						}
					}
				} catch (error) {
					console.error(`[SessionStore] Unhandled error in getSession at ${timestamp}:`, error);
					LogStore.getState().error("[Session] getSession crash: " + (error instanceof Error ? error.message : String(error)));
					LogStore.getState().reportError(error instanceof Error ? error : new Error(String(error)), true);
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
				const serialNumber = device.android_id;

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
					trackPosTelemetry("auth", "device_credentials_failed", error.message);
					return;
				}

				get().logLevel <= 1 &&
					console.log(
						"[SessionStore] authenticateDevice: success for",
						data.user?.email,
					);
				trackPosTelemetry("auth", "device_credentials_sign_in", undefined, {
					user_id: data.user?.id ?? "unknown",
				});
				set({ user: data.user });
			},

			// no dependencies
			getUser: () => get().user,

			// no dependencies
			signIn: async () => {
				// Always compute at sign-in time. Persisting Linking.createURL("/") breaks
				// Google OAuth after Metro host changes, release vs dev, or scheme updates.
				const redirectUrl = Linking.createURL("/");

				get().logLevel <= 1 && console.log("[SIGN IN] redirectUrl:", redirectUrl);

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
						throw new Error(
							error?.message || "OAuth provider did not return a URL"
						);
					}

					const result = await WebBrowser.openAuthSessionAsync(
						data.url,
						redirectUrl
					);

					WebBrowser.dismissBrowser();

					if (result.type === "success") {
						const { accessToken, refreshToken } = get().extractTokensFromUrl(
							result.url
						);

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

			authStateChangeHandler: () => {

				if (get().authSubscription) return;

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
							console.log(`[SessionStore] SIGNED_IN at ${timestamp} - user: ${userEmail}`);
							LogStore.getState().info("[Session] Signed in: " + userEmail);
							trackPosTelemetry("auth", "signed_in", undefined, {
								user_id: nextSession?.user?.id ?? "unknown",
							});
							set({ user: nextSession?.user ?? null });
							break;
						}
						case "TOKEN_REFRESHED": {
							console.log(`[SessionStore] TOKEN_REFRESHED at ${timestamp} - new expiry: ${nextSession?.expires_at}`);
							LogStore.getState().info(`[Session] Token refreshed, expires: ${nextSession?.expires_at}`);
							trackPosTelemetry(
								"session",
								"token_refreshed",
								nextSession?.expires_at != null
									? String(nextSession.expires_at)
									: undefined,
								nextSession?.user?.id
									? { user_id: nextSession.user.id }
									: undefined,
							);
							set({ user: nextSession?.user ?? null }); // ← this is the actual fix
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
							console.warn(`[SessionStore] SIGNED_OUT at ${timestamp} - Session ended unexpectedly or user signed out`);
							LogStore.getState().warn("[Session] Signed out");
							trackPosTelemetry("auth", "signed_out");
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

			resetSession: () => set({ sessionId: generateSessionId() }),
		}),
		{
			name: "session-2",
			version: 2,
			migrate: (persistedState: any) => {
				const s =
					persistedState && typeof persistedState === "object"
						? { ...persistedState }
						: {};
				delete s.REDIRECT_URL;
				return s;
			},
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				user: state.user,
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