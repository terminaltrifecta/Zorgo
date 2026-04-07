import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DeviceInfo from "react-native-device-info";
import { supabase } from "../utils/supabase";
import type { DeviceRecord, AppSource } from "../../universal/interfaces";
import LogStore from "../../universal/store/LogStore";
import LocationStore from "../../universal/store/LocationStore";
import { trackPosTelemetry } from "../../universal/utils/trackPosTelemetry";

interface DeviceState {
	device: DeviceRecord | null;
	androidId: string | null;
	appSource: AppSource | null;
	appVersion: string;
	status: "idle" | "loading" | "verified" | "unverified" | "error";
	error: string | null;

	initialize: (appSource: AppSource) => Promise<void>;
	verifyDevice: () => Promise<boolean>;
	registerDevice: (locationId: number) => Promise<void>;
}


export async function getDeviceSerial(): Promise<string> {

	const androidId = await DeviceInfo.getAndroidId();

	return androidId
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

			initialize: async (appSource) => {
				set({ status: "loading", appSource, error: null });

				console.log("[devicestore.ts] app source: ", appSource)

				try {
					const androidId = await DeviceInfo.getAndroidId();

					if (!androidId || androidId === "unknown") {
						throw new Error("Unable to retrieve Android ID");
					}

					LogStore.getState().info("[Device] Android ID: " + androidId);
					set({ androidId });

					const verified = await get().verifyDevice();

					if (!verified) {
						const lastLocationId =
							LocationStore.getState().selectedLocation?.location_id ?? null;

						console.warn("[DeviceStore] Device not registered:", androidId);
						LogStore.getState().warn("[Device] Not registered: " + androidId);
						trackPosTelemetry("device", "unregistered", undefined, {
							android_id: androidId,
							has_last_location: lastLocationId != null,
						});

						if (lastLocationId == null) {
							const message =
								"Device not registered and no persisted selected location is available";
							set({ status: "unverified", error: message });
							LogStore.getState().warn("[Device] " + message);
							return;
						}

						await get().registerDevice(lastLocationId);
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
				const androidId = get().androidId;

				if (!androidId) {
					set({ status: "error", error: "No Android ID" });
					return false;
				}

				const { data, error } = await supabase
					.from("devices")
					.select("*")
					.eq("android_id", androidId)
					.maybeSingle();

				if (error) {
					console.error("[DeviceStore] Query failed:", error.message);
					set({ status: "error", error: error.message });
					return false;
				}

				if (!data) {
					set({ device: null, status: "unverified" });
					return false;
				}

				set({ device: data, status: "verified" });
				console.log("[DeviceStore] Verified:", data.device_id);
				LogStore.getState().info("[Device] Verified: " + data.device_id);
				trackPosTelemetry("device", "verified", undefined, {
					device_id: data.device_id,
				});
				return true;
			},

			registerDevice: async (locationId: number) => {
				const { androidId, appSource, status } = get();
				if (!androidId || !appSource || status === "verified") return;

				set({ status: "loading", error: null });

				const { data: existingDevice, error: existingDeviceError } = await supabase
					.from("devices")
					.select("*")
					.eq("android_id", androidId)
					.maybeSingle();

				if (existingDeviceError) {
					console.error(
						"[DeviceStore] Existing device lookup failed:",
						existingDeviceError.message,
					);
					LogStore.getState().error(
						"[Device] Existing device lookup failed: " +
							existingDeviceError.message,
					);
					set({ status: "error", error: existingDeviceError.message });
					return;
				}

				if (existingDevice) {
					set({ device: existingDevice, status: "verified", error: null });
					LogStore.getState().info(
						"[Device] Existing registration found: " + existingDevice.device_id,
					);
					trackPosTelemetry("device", "existing_registration_found", undefined, {
						device_id: existingDevice.device_id,
						location_id: existingDevice.location_id,
					});
					return;
				}

				const { data: typeData } = await supabase
					.from("device_types")
					.select("device_type_id")
					.ilike("device_type_name", appSource)
					.maybeSingle();

				if (!typeData) {
					console.error("[DeviceStore] No matching device_type for:", appSource);
					set({
						status: "error",
						error: `No matching device_type for ${appSource}`,
					});
					return;
				}

				const { data: insertedDevice, error } = await supabase
					.from("devices")
					.insert({
						android_id: androidId,
						device_type: typeData.device_type_id,
						location_id: locationId,
						active: true,
						device_name: null,
					})
					.select("*")
					.single();

				if (error) {
					console.error("[DeviceStore] Auto-registration failed:", error.message);
					LogStore.getState().error("[Device] Auto-registration failed: " + error.message);
					trackPosTelemetry("device", "auto_register_failed", error.message, {
							location_id: locationId,
						});
					set({ status: "error", error: error.message });
					return;
				}

				LogStore.getState().info("[Device] Auto-registered at location " + locationId);
				trackPosTelemetry("device", "auto_registered", undefined, {
					location_id: locationId,
				});

				if (insertedDevice) {
					set({ device: insertedDevice, status: "verified", error: null });
					LogStore.getState().info(
						"[Device] Registration verified: " + insertedDevice.device_id,
					);
					return;
				}

				await get().verifyDevice();
			},
		}),
		{
			name: "device",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				device: state.device,
				androidId: state.androidId,
				appSource: state.appSource,
			}),
		},
	),
);

export default useDeviceStore;
export const useDeviceId = () =>
	useDeviceStore((state) => state.device?.device_id ?? null);
export const useDeviceStatus = () =>
	useDeviceStore((state) => state.status);
