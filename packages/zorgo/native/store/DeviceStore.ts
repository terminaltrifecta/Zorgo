import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DeviceInfo from "react-native-device-info";
import { supabase } from "../utils/supabase";
import type { AppSource } from "../../universal/interfaces";
import { LocationStore } from "../../universal/store";

interface DeviceRecord {
	id: string;
	miradore_id: string | null;
	name: string | null;
	franchise_id: number;
}

type DeviceStatus = "uninitialized" | "loading" | "verified" | "unverified" | "error";

interface DeviceState {
	status: DeviceStatus;
	device: DeviceRecord | null;
	miradoreId: string | null;
	appSource: AppSource | null;
	appVersion: string;
	error: string | null;

	initialize: (appSource: AppSource) => Promise<void>;
	verifyDevice: () => Promise<boolean>;
	getDeviceId: () => string | null;
	getFranchiseId: () => number | null;
	getDeviceName: () => string | null;
	reset: () => void;
}

const initialState = {
	status: "uninitialized" as DeviceStatus,
	device: null as DeviceRecord | null,
	miradoreId: null as string | null,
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
					const miradoreId = await getMiradoreId();

					if (!miradoreId) {
						throw new Error("Unable to retrieve miradore ID");
					}

					set({ miradoreId });

					const verified = await get().verifyDevice();

					if (!verified) {
						console.warn(
							"[DeviceStore] Device not registered. Miradore ID:",
							miradoreId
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
				const miradoreId = get().miradoreId;
				const locationStore = LocationStore.getState();
				const selectedFranchiseId = locationStore.franchiseId ?? null;

				if (!miradoreId) {
					set({ status: "error", error: "No miradore ID available" });
					return false;
				}

				let query = supabase
					.from("devices")
					.select("id, miradore_id, name, franchise_id")
					.eq("miradore_id", miradoreId);

				if (selectedFranchiseId) {
					query = query.eq("franchise_id", selectedFranchiseId);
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
				console.log("[DeviceStore] Device verified:", data.id);
				return true;
			},

			getDeviceId: () => {
				return get().device?.id ?? null;
			},

			getFranchiseId: () => {
				return get().device?.franchise_id ?? null;
			},

			getDeviceName: () => {
				return get().device?.name ?? null;
			},

			reset: () => {
				set(initialState);
			},
		}),
		{
			name: "device-store",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				device: state.device,
				miradoreId: state.miradoreId,
				appSource: state.appSource,
			}),
		}
	)
);

export const useDeviceId = () => useDeviceStore((s) => s.getDeviceId());
export const useDeviceStatus = () => useDeviceStore((s) => s.status);
export const useDeviceError = () => useDeviceStore((s) => s.error);
export const useDevice = () => useDeviceStore((s) => s.device);
export const useDeviceFranchiseId = () => useDeviceStore((s) => s.getFranchiseId());
export const useDeviceName = () => useDeviceStore((s) => s.getDeviceName());

export default useDeviceStore;

async function getMiradoreId(): Promise<string> {
	return DeviceInfo.getUniqueId();
}
