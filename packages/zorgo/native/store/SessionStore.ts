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

import { DeviceRecord, Employee } from "../../universal/interfaces";
import DeviceStore from "./DeviceStore";
import {
	fetchDeviceCredentials,
	getDeviceSecret,
	type DeviceCredentialsResponse,
} from "../utils/deviceAuth";

const EMPLOYEE_SELECT_COLUMNS =
	"employee_id, first_name, last_name, phone_number, pin, display_name, franchise_id, email, config, user_id, pay_rate";
export const EMPLOYEE_PHONE_EXISTS_ERROR = "EMPLOYEE_PHONE_EXISTS";

function generateSessionId(): string {
	const hex = () => Math.random().toString(16).slice(2);
	return `ses_${hex()}${hex()}`;
}

interface SessionState {
	user: User | null;
	activeEmployee: Employee | null;
	employees: Employee[];
	employeeFranchiseId: number | null;
	sessionId: string;
	logLevel: number;
	authBootstrapStatus:
	| "idle"
	| "loading"
	| "authenticated"
	| "activation_required"
	| "error";
	manualSignOutInFlight: boolean;

	start: (device?: DeviceRecord) => Promise<void>;
	signIn: () => Promise<void>;
	signOut: () => Promise<void>;
	clearLocalAuthState: () => Promise<void>;
	extractTokensFromUrl: (url: string) => {
		accessToken: string | null;
		refreshToken: string | null;
	};

	getUser: () => User | null;
	setActiveEmployee: (employee?: Employee | null) => void;
	clearActiveEmployee: () => void;
	fetchEmployeesForFranchise: (franchiseId: number) => Promise<Employee[]>;
	resolveEmployeeFranchiseId: (device?: DeviceRecord | null) => Promise<number | null>;
	upsertEmployee: (input: {
		firstName: string;
		lastName: string;
		displayName: string;
		email: string;
		phoneNumber: string;
		pin: string;
		franchiseId: number;
	}) => Promise<Employee>;

	timeInitialized: Date;

	getTimeInitialized: () => Date;

	authenticateDevice: (device: DeviceRecord) => Promise<void>;

	authSubscription: Subscription | null;
	authStateChangeHandler: () => void;
	cleanup: () => void;

	getAuthHeaders: () => Promise<Record<string, string>>;

	resetSession: () => void;
	resolveDeviceSession: (device?: DeviceRecord | null) => Promise<void>;
	isCurrentDeviceUser: (user: User | null, device?: DeviceRecord | null) => boolean;
}

export const useSessionStore = create<SessionState>()(
	persist(
		(set, get) => ({
			user: null,
			activeEmployee: null,
			employees: [],
			employeeFranchiseId: null,
			sessionId: generateSessionId(),
			timeInitialized: new Date(),
			logLevel: 2, // 1 for information, 2 for warnings, 3 for errors
			authBootstrapStatus: "idle",
			manualSignOutInFlight: false,
			authSubscription: null,
			// init
			start: async (passedDevice?: DeviceRecord) => {
				const timestamp = new Date().toISOString();
				set({ authBootstrapStatus: "loading" });
				get().authStateChangeHandler();

				try {
					await get().resolveDeviceSession(passedDevice ?? DeviceStore.getState().device);
					const franchiseId = await get().resolveEmployeeFranchiseId(
						passedDevice ?? DeviceStore.getState().device,
					);

					if (franchiseId) {
						await get().fetchEmployeesForFranchise(franchiseId);
					} else {
						set({ employees: [], employeeFranchiseId: null });
					}
				} catch (error) {
					console.error(`[SessionStore] Unhandled error in getSession at ${timestamp}:`, error);
					LogStore.getState().error("[Session] getSession crash: " + (error instanceof Error ? error.message : String(error)));
					LogStore.getState().reportError(error instanceof Error ? error : new Error(String(error)), true);
					set({
						user: null,
						activeEmployee: null,
						employees: [],
						employeeFranchiseId: null,
						authBootstrapStatus: "error",
					});
				}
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
				const androidId = device.android_id;
				const deviceSecret = await getDeviceSecret();

				console.log("device secret", deviceSecret);
				console.log("androidId", androidId);

				if (!androidId || !deviceSecret) {
					throw new Error("Missing device auth secret or androidId");
				}

				get().logLevel <= 1 &&
					console.log(
						"[SessionStore] authenticateDevice: requesting credentials for androidId:",
						androidId,
					);

				const { email, password }: DeviceCredentialsResponse =
					await fetchDeviceCredentials({
						androidId,
						deviceSecret,
					});

				const { data, error } = await supabase.auth.signInWithPassword({ email, password });

				if (error) {
					console.error("[SessionStore] authenticateDevice: signInWithPassword failed:", error.message);
					trackPosTelemetry("auth", "device_credentials_failed", error.message);
					throw error;
				}

				get().logLevel <= 1 &&
					console.log(
						"[SessionStore] authenticateDevice: success for",
						data.user?.email,
					);
				trackPosTelemetry("auth", "device_credentials_sign_in", undefined, {
					user_id: data.user?.id ?? "unknown",
				});
				set({ user: data.user, authBootstrapStatus: "authenticated" });
			},

			// no dependencies
			getUser: () => get().user,

			setActiveEmployee: (employee) => {
				set({ activeEmployee: employee ?? null });
			},

			clearActiveEmployee: () => {
				set({ activeEmployee: null });
			},

			fetchEmployeesForFranchise: async (franchiseId) => {
				const { data, error } = await supabase
					.from("employees")
					.select(EMPLOYEE_SELECT_COLUMNS)
					.eq("franchise_id", franchiseId)
					.order("display_name", { ascending: true });

				if (error) {
					throw error;
				}

				const employees = (data ?? []) as Employee[];
				set({ employees, employeeFranchiseId: franchiseId });
				return employees;
			},

			resolveEmployeeFranchiseId: async (device) => {
				const currentDevice = device ?? DeviceStore.getState().device;
				if (!currentDevice?.location_id) {
					return null;
				}

				const { data, error } = await supabase
					.from("locations")
					.select("franchise_id")
					.eq("location_id", currentDevice.location_id)
					.maybeSingle();

				if (error) {
					throw error;
				}

				return data?.franchise_id ? Number(data.franchise_id) : null;
			},

			upsertEmployee: async (input) => {
				const franchiseId = Number(input.franchiseId);
				const phoneDigits = input.phoneNumber.replace(/\D/g, "");
				const normalizedEmail = input.email.replace(/\s+/g, "").toLowerCase();
				const normalizedPhone = Number(phoneDigits);
				const normalizedPin = Number(input.pin);

				if (!franchiseId) {
					throw new Error("No franchise selected");
				}
				if (!normalizedEmail) {
					throw new Error("Email is required");
				}
				if (!input.displayName.trim()) {
					throw new Error("Display name is required");
				}
				if (!Number.isFinite(normalizedPhone) || phoneDigits.length !== 10) {
					throw new Error("Phone number is invalid");
				}
				if (!Number.isInteger(normalizedPin) || normalizedPin < 0 || normalizedPin > 9999) {
					throw new Error("PIN is invalid");
				}

				const { data: existingByEmail, error: emailLookupError } = await supabase
					.from("employees")
					.select(EMPLOYEE_SELECT_COLUMNS)
					.eq("franchise_id", franchiseId)
					.ilike("email", normalizedEmail)
					.limit(1)
					.maybeSingle();

				if (emailLookupError) {
					throw emailLookupError;
				}

				const { data: existingByPhone, error: phoneLookupError } = await supabase
					.from("employees")
					.select(EMPLOYEE_SELECT_COLUMNS)
					.eq("franchise_id", franchiseId)
					.eq("phone_number", normalizedPhone)
					.limit(1)
					.maybeSingle();

				if (phoneLookupError) {
					throw phoneLookupError;
				}

				if (
					existingByPhone?.employee_id &&
					Number(existingByPhone.employee_id) !== Number(existingByEmail?.employee_id)
				) {
					throw new Error(EMPLOYEE_PHONE_EXISTS_ERROR);
				}

				const displayName = input.displayName.trim();
				const payload = {
					first_name: input.firstName.trim(),
					last_name: input.lastName.trim(),
					phone_number: normalizedPhone,
					pin: normalizedPin,
					display_name: displayName,
					franchise_id: franchiseId,
					email: normalizedEmail,
				};

				let savedEmployee: Employee | null = null;

				if (existingByEmail?.employee_id) {
					const { data, error } = await supabase
						.from("employees")
						.update(payload)
						.eq("employee_id", existingByEmail.employee_id)
						.select(EMPLOYEE_SELECT_COLUMNS)
						.single();

					if (error) {
						throw error;
					}

					savedEmployee = data as Employee;
				} else {
					const { data: latestEmployee, error: latestEmployeeError } = await supabase
						.from("employees")
						.select("employee_id")
						.order("employee_id", { ascending: false })
						.limit(1)
						.maybeSingle();

					if (latestEmployeeError) {
						throw latestEmployeeError;
					}

					const { data, error } = await supabase
						.from("employees")
						.insert({
							employee_id: Number(latestEmployee?.employee_id ?? 0) + 1,
							...payload,
						})
						.select(EMPLOYEE_SELECT_COLUMNS)
						.single();

					if (error) {
						throw error;
					}

					savedEmployee = data as Employee;
				}

				const employees = await get().fetchEmployeesForFranchise(franchiseId);
				return (
					employees.find(
						(employee) => Number(employee.employee_id) === Number(savedEmployee?.employee_id),
					) ?? savedEmployee
				);
			},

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
				set({ manualSignOutInFlight: true });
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
					set({ manualSignOutInFlight: false, authBootstrapStatus: "activation_required" });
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
					activeEmployee: null,
					employees: [],
					employeeFranchiseId: null,
				});
			},

			resolveDeviceSession: async (device) => {
				const timestamp = new Date().toISOString();
				const { data, error } = await supabase.auth.getSession();

				if (error) {
					console.error(`[SessionStore] Session recovery failed at ${timestamp}:`, error.message);
					LogStore.getState().error("[Session] Recovery failed: " + error.message);
					set({
						user: null,
						activeEmployee: null,
						employees: [],
						employeeFranchiseId: null,
					});
				} else {
					const user = data.session?.user ?? null;
					set({ user });

					if (user && get().isCurrentDeviceUser(user, device)) {
						console.log(`[SessionStore] Session recovered for ${user.email} at ${timestamp}`);
						LogStore.getState().info("[Session] Recovered: " + user.email);
						trackPosTelemetry("session", "recovered", undefined, {
							user_id: user.id,
						});
						set({ authBootstrapStatus: "authenticated" });
						return;
					}

					if (user) {
						await supabase.auth.signOut({ scope: "local" });
						set({
							user: null,
							activeEmployee: null,
							employees: [],
							employeeFranchiseId: null,
						});
					}
				}

				const currentDevice = device ?? DeviceStore.getState().device;
				if (currentDevice?.active) {
					try {
						await get().authenticateDevice(currentDevice);
						return;
					} catch (authError) {
						console.warn("[SessionStore] Device credential sign-in failed:", authError);
					}
				}

				set({
					user: null,
					activeEmployee: null,
					employees: [],
					employeeFranchiseId: null,
					authBootstrapStatus: "activation_required",
				});
			},

			isCurrentDeviceUser: (user, device) => {
				if (!user || !device) {
					return false;
				}

				return String(user.user_metadata?.device_id ?? "") === String(device.device_id);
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
							set({
								user: nextSession?.user ?? null,
								authBootstrapStatus: nextSession?.user ? "authenticated" : "loading",
							});
							break;
						}
						case "TOKEN_REFRESHED": {
							const prevExpiry = get().user?.app_metadata?.expires_at ?? null;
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
							LogStore.getState().track("auth_token_refresh_attempt", {
								result: "success",
								old_expires_at: typeof prevExpiry === "number" ? prevExpiry : null,
								new_expires_at: nextSession?.expires_at ?? null,
								latency_ms: 0,
							});
							set({
								user: nextSession?.user ?? null,
								authBootstrapStatus: nextSession?.user ? "authenticated" : get().authBootstrapStatus,
							});
							break;
						}
						case "USER_UPDATED": {
							get().logLevel <= 1 &&
								console.log(
									`[SessionStore] USER_UPDATED at ${timestamp} - user: ${userEmail}`,
								);
							set({
								user: nextSession?.user ?? null,
								authBootstrapStatus: nextSession?.user ? "authenticated" : get().authBootstrapStatus,
							});
							break;
						}
						case "SIGNED_OUT": {
							console.warn(`[SessionStore] SIGNED_OUT at ${timestamp} - Session ended unexpectedly or user signed out`);
							LogStore.getState().warn("[Session] Signed out");
							trackPosTelemetry("auth", "signed_out");

							if (!get().manualSignOutInFlight) {
								const lastUser = get().user;
								LogStore.getState().track("auth_signed_out_unexpected", {
									last_known_expires_at: null,
									last_known_user_id: lastUser?.id ?? null,
									has_refresh_token: false,
									ms_since_last_refresh: null,
								});
								LogStore.getState().flushNow();
							}

							set({
								user: null,
								activeEmployee: null,
								employees: [],
								employeeFranchiseId: null,
							});

							if (get().manualSignOutInFlight) {
								set({ authBootstrapStatus: "activation_required" });
								break;
							}

							const device = DeviceStore.getState().device;
							if (device?.active) {
								try {
									await get().authenticateDevice(device);
									break;
								} catch (reauthError) {
									console.warn("[SessionStore] Automatic re-auth failed:", reauthError);
								}
							}

							set({ authBootstrapStatus: "activation_required" });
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

			resetSession: () => set({ sessionId: generateSessionId(), activeEmployee: null }),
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
