import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DeviceInfo from "react-native-device-info";
import { supabase, setDeviceAuth } from "../utils/supabase";
import type { DeviceRecord, AppSource } from "../../universal/interfaces";
import LogStore from "../../universal/store/LogStore";

import { Platform, NativeModules } from 'react-native';


interface DeviceState {
	device: DeviceRecord | null;
	serialNumber: string | null;
	appSource: AppSource | null;
	appVersion: string;
	status: "idle" | "loading" | "verified" | "unverified" | "error";
	error: string | null;

	initialize: (appSource: AppSource) => Promise<void>;
	verifyDevice: () => Promise<boolean>;
}


export async function getDeviceSerial(): Promise<string> {
	const serial = await DeviceInfo.getSerialNumber();

	if (serial && serial !== "unknown") {
		return serial;
	}

	// Emulator fallback — use Android ID as a stable substitute
	if (__DEV__) {
		const androidId = await DeviceInfo.getAndroidId();
		console.warn("[DeviceStore] Serial unavailable, using Android ID as fallback (dev only)");
		return `DEV-${androidId}`;
	}

	throw new Error("Unable to retrieve device serial number");
}

const useDeviceStore = create<DeviceState>()(
	persist(
		(set, get) => ({
			device: null,
			serialNumber: null,
			appSource: null,
			appVersion: DeviceInfo.getVersion(),
			status: "idle",
			error: null,

			initialize: async (appSource) => {
				set({ status: "loading", appSource, error: null });

				try {
					console.log("DeviceStore.initialize.try: about to get serial number...")
					const serialNumber = await getDeviceSerial();

					console.log("fetched serial numba", serialNumber)
					if (!serialNumber || serialNumber === "unknown") {
						throw new Error("Unable to retrieve device identifier");
					}

				console.log("[DeviceStore] Android ID:", serialNumber);
				LogStore.getState().info("[Device] Android ID: " + serialNumber);
				set({ serialNumber });

					const verified = await get().verifyDevice();

				if (!verified) {
					console.warn(
						"[DeviceStore] Device not registered:",
						serialNumber,
					);
					LogStore.getState().warn("[Device] Not registered: " + serialNumber);
					set({ status: "unverified" });
				}
			} catch (err) {
				const message =
					err instanceof Error ? err.message : "Unknown error";
				console.error("[DeviceStore] Init failed:", message);
				LogStore.getState().error("[Device] Init failed: " + message);
				set({ status: "error", error: message });
			}
			},

			verifyDevice: async () => {
				const serialNumber = get().serialNumber;

				if (!serialNumber) {
					set({ status: "error", error: "No device identifier" });
					return false;
				}

				const { data, error } = await supabase
					.from("devices")
					.select("*")
					.eq("serial_number", serialNumber)
					.maybeSingle();

				if (error) {
					console.error("[DeviceStore] Query failed:", error.message);
					set({ status: "error", error: error.message });
					return false;
				}

				if (!data) {
					set({ device: null, status: "unverified" });
					setDeviceAuth(null);
					return false;
				}

			set({ device: data, status: "verified" });
			setDeviceAuth(data.device_id);
			console.log("[DeviceStore] Verified:", data.device_id);
			LogStore.getState().info("[Device] Verified: " + data.device_id);

				return true;
			},
		}),
		{
			name: "device",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				device: state.device,
				serialNumber: state.serialNumber,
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
