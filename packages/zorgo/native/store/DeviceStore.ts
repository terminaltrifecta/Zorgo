import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DeviceInfo from "react-native-device-info";
import type { DeviceRecord, AppSource } from "../../universal/interfaces";
import LogStore from "../../universal/store/LogStore";
import { trackPosTelemetry } from "../../universal/utils/trackPosTelemetry";
import {
	createActivationRequest,
	fetchDeviceToken,
	fetchRefreshDeviceToken,
	generateDeviceSecret,
	getActivationStatus,
	sha256Hex,
	type DeviceActivationState,
} from "../../universal/utils/authUtils";
import {
	clearStoredActivationState,
	clearPendingDeviceSecret,
	deleteDeviceSecret,
	getDeviceSecret,
	getStoredActivationState,
	promotePendingDeviceSecret,
	setPendingDeviceSecret,
	setStoredActivationState,
} from "../utils/deviceAuth";
import { supabase } from "../utils/supabase";

interface DeviceState {
	device: DeviceRecord | null;
	androidId: string | null;
	appSource: AppSource | null;
	appVersion: string;
	status: "idle" | "loading" | "verified" | "unverified" | "error";
	error: string | null;
	activation: DeviceActivationState | null;
	deviceToken: string | null;
	deviceRefreshToken: string | null;

	initialize: (appSource: AppSource) => Promise<void>;
	verifyDevice: () => Promise<boolean>;
	refreshDeviceToken: () => Promise<boolean>;
	getToken: () => Promise<string | null>;
	startActivation: (
		forceNew?: boolean,
	) => Promise<DeviceActivationState | null>;
	refreshActivationStatus: () => Promise<DeviceActivationState | null>;
	clearActivation: (dropSecret?: boolean) => Promise<void>;
	clearDeviceToken: () => void;
}

export async function getDeviceSerial(): Promise<string> {
	const androidId = await DeviceInfo.getAndroidId();

	return androidId;
}

const useDeviceStore = create<DeviceState>()(
	persist(
		(set, get) => ({
			device: null,
			androidId: null,
			appSource: null,
			appVersion: DeviceInfo.getVersion(),
			status: "idle",
			error: null,
			activation: null,
			deviceToken: null,
			deviceRefreshToken: null,

			initialize: async (appSource) => {
				set({ status: "loading", appSource, error: null });

				try {
					const androidId = await DeviceInfo.getAndroidId();

					if (!androidId || androidId === "unknown") {
						throw new Error("Unable to retrieve Android ID");
					}

					LogStore.getState().info("[Device] Android ID: " + androidId);
					set({ androidId });

					const storedActivation = await getStoredActivationState();
					if (storedActivation) {
						set({ activation: storedActivation });
					}

					const verified = await get().verifyDevice();

					if (!verified) {
						console.warn("[DeviceStore] Device not registered:", androidId);
						LogStore.getState().warn("[Device] Not registered: " + androidId);
						trackPosTelemetry("device", "unregistered", undefined, {
							android_id: androidId,
						});
						set({ status: "unverified", device: null });
					}
				} catch (err) {
					const message = err instanceof Error ? err.message : "Unknown error";
					console.error("[DeviceStore] Init failed:", message);
					LogStore.getState().error("[Device] Init failed: " + message);
					trackPosTelemetry("device", "init_failed", message);
					set({ status: "error", error: message });
				}
			},

			verifyDevice: async () => {
				const { androidId, appSource } = get();

				if (!androidId) {
					set({ status: "error", error: "No Android ID" });
					return false;
				}

				const deviceSecret = await getDeviceSecret();
				if (!deviceSecret) {
					set({ device: null, status: "unverified" });
					return false;
				}

				try {
					const { token, refreshToken, deviceId, locationId } =
						await fetchDeviceToken({
							androidId,
							deviceSecret,
						});

					await clearStoredActivationState();

					const device: DeviceRecord = {
						device_id: deviceId,
						location_id: locationId,
						android_id: androidId,
						app_source: appSource,
						active: true,
						device_type: 0,
						device_name: null,
						last_seen: null,
					};

					set({
						device,
						deviceToken: token,
						deviceRefreshToken: refreshToken,
						status: "verified",
						error: null,
						activation: null,
					});
					await supabase.auth.setSession({ access_token: token, refresh_token: refreshToken });
					LogStore.getState().info("[Device] Verified: " + deviceId);
					trackPosTelemetry("device", "verified", undefined, {
						device_id: deviceId,
					});
					return true;
				} catch (err) {
					const message = err instanceof Error ? err.message : "Unknown error";
					console.warn("[DeviceStore] verifyDevice failed:", message);
					set({ device: null, status: "unverified" });
					return false;
				}
			},

			refreshDeviceToken: async () => {
				const storedRefreshToken = get().deviceRefreshToken;
				if (!storedRefreshToken) return false;
				try {
					const { token, refreshToken } = await fetchRefreshDeviceToken({
						refreshToken: storedRefreshToken,
					});
					set({ deviceToken: token, deviceRefreshToken: refreshToken });
					return true;
				} catch {
					set({
						deviceToken: null,
						deviceRefreshToken: null,
						status: "unverified",
					});
					return false;
				}
			},

			getToken: async () => {
				let token = get().deviceToken;
				if (token) {
					try {
						const b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
						const pad = b64.length % 4 ? "=".repeat(4 - b64.length % 4) : "";
						const { exp } = JSON.parse(atob(b64 + pad)) as { exp: number };
						if (exp * 1000 < Date.now() + 60_000) {
							await get().refreshDeviceToken();
							token = get().deviceToken;
						}
					} catch { /* malformed — gateway will reject if truly invalid */ }
					if (token) return token;
				}
				// Employee OAuth path
				const { data: { session } } = await supabase.auth.getSession();
				return session?.access_token ?? null;
			},

			clearDeviceToken: () =>
				set({ deviceToken: null, deviceRefreshToken: null }),

			startActivation: async (forceNew = false) => {
				const { androidId, appSource, activation } = get();
				if (!androidId || !appSource) {
					throw new Error("Device activation requires androidId and appSource");
				}

				if (!forceNew && activation?.status === "pending") {
					return activation;
				}

				const savedDeviceSecret = await getDeviceSecret();
				let activationSecret = savedDeviceSecret;
				if (!activationSecret || forceNew) {
					activationSecret = generateDeviceSecret();
					await setPendingDeviceSecret(activationSecret);
				}

				const deviceSecretHash = await sha256Hex(activationSecret);
				const deviceName = DeviceInfo.getModel();
				const nextActivation = await createActivationRequest({
					androidId,
					appSource,
					deviceName,
					deviceSecretHash,
				});

				await setStoredActivationState(nextActivation);
				set({ activation: nextActivation, status: "unverified", error: null });
				return nextActivation;
			},

			refreshActivationStatus: async () => {
				const activation = get().activation;
				if (!activation?.requestId) {
					return null;
				}

				const nextStatus = await getActivationStatus(activation.requestId);
				const nextActivation = { ...activation, status: nextStatus };

				await setStoredActivationState(nextActivation);
				set({ activation: nextActivation });

				if (nextStatus === "approved" || nextStatus === "claimed") {
					await promotePendingDeviceSecret();
					await get().verifyDevice();
				}

				return nextActivation;
			},

			clearActivation: async (dropSecret = false) => {
				await clearStoredActivationState();
				if (dropSecret) {
					await deleteDeviceSecret();
				}
				await clearPendingDeviceSecret();
				set({ activation: null });
			},
		}),
		{
			name: "device",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				device: state.device,
				androidId: state.androidId,
				appSource: state.appSource,
				activation: state.activation,
				deviceToken: state.deviceToken,
				deviceRefreshToken: state.deviceRefreshToken,
			}),
		},
	),
);

export default useDeviceStore;
export const useDeviceId = () =>
	useDeviceStore((state) => state.device?.device_id ?? null);
export const useDeviceStatus = () => useDeviceStore((state) => state.status);
