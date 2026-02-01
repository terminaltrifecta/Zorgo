import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DeviceInfo from "react-native-device-info";
import { supabase, setDeviceAuth as setNativeDeviceAuth } from "../utils/supabase";
import type { AppSource } from "../../universal/interfaces";
import { LocationStore } from "../../universal/store";
import { setDeviceAuth as setUniversalDeviceAuth } from "../../universal/utils/supabase";

interface DeviceRecord {
	device_id: number;
	serial_number: string | null;
	device_name: string | null;
	location_id: number;
}

type DeviceStatus = "uninitialized" | "loading" | "verified" | "unverified" | "error";

interface DeviceState {
	status: DeviceStatus;
	device: DeviceRecord | null;
	serialNumber: string | null;
	appSource: AppSource | null;
	appVersion: string;
	error: string | null;

	initialize: (appSource: AppSource) => Promise<void>;
	verifyDevice: () => Promise<boolean>;
	getDeviceId: () => number | null;
	getLocationId: () => number | null;
	getDeviceName: () => string | null;
	reset: () => void;
}

const initialState = {
	status: "uninitialized" as DeviceStatus,
	device: null as DeviceRecord | null,
	serialNumber: null as string | null,
	appSource: null as AppSource | null,
	appVersion: DeviceInfo.getVersion(),
	error: null as string | null,
};

export const useDeviceStore = create<DeviceState>()(
	persist(
		(set, get) => ({
			...initialState,

			initialize: async (appSource: AppSource) => {
				set({ status: "loading", appSource, error: null });

				try {
					const serialNumber = await getSerialNumber();

					if (!serialNumber) {
						throw new Error("Unable to retrieve serial number");
					}

					set({ serialNumber });

					const verified = await get().verifyDevice();

					if (!verified) {
						console.warn(
							"[DeviceStore] Device not registered. Serial Number:",
							serialNumber
						);
						set({ status: "unverified" });
					}
				} catch (err) {
					const message = err instanceof Error ? err.message : "Unknown error";
					console.error("[DeviceStore] Initialization failed:", message);
					set({ status: "error", error: message });
				}
			},

			verifyDevice: async () => {
				const serialNumber = get().serialNumber;
				const locationStore = LocationStore.getState();
				const selectedLocationId = locationStore.selectedLocation?.location_id ?? null;

				if (!serialNumber) {
					set({ status: "error", error: "No serial number available" });
					return false;
				}

				let query = supabase
					.from("devices")
					.select("device_id, serial_number, device_name, location_id")
					.eq("serial_number", serialNumber);

				if (selectedLocationId) {
					query = query.eq("location_id", selectedLocationId);
				}

				const { data, error } = await query.maybeSingle();

				if (error) {
					console.error("[DeviceStore] Verification query failed:", error.message);
					set({ status: "error", error: error.message });
					return false;
				}

				if (!data) {
					set({ device: null, status: "unverified" });
					return false;
				}

				set({ device: data, status: "verified" });
				setNativeDeviceAuth(data.device_id);
				setUniversalDeviceAuth(data.device_id);
				console.log("[DeviceStore] Device verified:", data.device_id);
				return true;
			},

			getDeviceId: () => {
				return get().device?.device_id ?? null;
			},

			getLocationId: () => {
				return get().device?.location_id ?? null;
			},

			getDeviceName: () => {
				return get().device?.device_name ?? null;
			},

			reset: () => {
				set(initialState);
				setNativeDeviceAuth(null);
				setUniversalDeviceAuth(null);
			},
		}),
		{
			name: "device-store",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				device: state.device,
				serialNumber: state.serialNumber,
				appSource: state.appSource,
			}),
		}
	)
);

export const useDeviceId = () => useDeviceStore((s) => s.getDeviceId());
export const useDeviceStatus = () => useDeviceStore((s) => s.status);
export const useDeviceError = () => useDeviceStore((s) => s.error);
export const useDevice = () => useDeviceStore((s) => s.device);
export const useDeviceLocationId = () => useDeviceStore((s) => s.getLocationId());
export const useDeviceName = () => useDeviceStore((s) => s.getDeviceName());

export default useDeviceStore;

async function getSerialNumber(): Promise<string> {
	return DeviceInfo.getSerialNumber();
}
