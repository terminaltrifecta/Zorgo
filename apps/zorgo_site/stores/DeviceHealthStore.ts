import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { supabase } from "@zorgo";
import type { DeviceWithHealth, DeviceError, DeviceHealthRow } from "@zorgo/universal/interfaces";

const logLevel = 1;

interface DeviceHealthState {
	devices: DeviceWithHealth[];
	errors: DeviceError[];
	criticalErrors: DeviceError[];
	healthHistory: DeviceHealthRow[];
	loading: boolean;

	fetchDevices: (locationId: number) => Promise<void>;
	fetchErrors: (deviceId: number, limit?: number) => Promise<void>;
	fetchAllErrors: (locationId: number, limit?: number) => Promise<void>;
	fetchCriticalErrors: (deviceId: number, limit?: number) => Promise<void>;
	fetchHealthHistory: (deviceId: number, limit?: number) => Promise<void>;
}

const useDeviceHealthStore = create<DeviceHealthState>()(
	devtools(
		(set) => ({
			devices: [],
			errors: [],
			criticalErrors: [],
			healthHistory: [],
			loading: false,

			fetchDevices: async (locationId) => {
				set({ loading: true });

				const { data: devices, error: devErr } = await supabase
					.from("devices")
					.select("*")
					.eq("location_id", locationId);

				if (devErr || !devices) {
					logLevel <= 3 && console.error("[DEVICE HEALTH] Failed to fetch devices:", devErr);
					set({ loading: false });
					return;
				}

				const ids = devices.map((d: any) => d.device_id);

				const { data: health } = await supabase
					.from("device_health")
					.select("*")
					.in("device_id", ids)
					.order("created_at", { ascending: false });

				const latestPerDevice = new Map<number, any>();
				for (const row of health ?? []) {
					if (!latestPerDevice.has(row.device_id)) {
						latestPerDevice.set(row.device_id, row);
					}
				}

				set({
					devices: devices.map((d: any) => ({
						...d,
						status: latestPerDevice.get(d.device_id)?.status ?? "unknown",
						failure_reason: latestPerDevice.get(d.device_id)?.failure_reason ?? null,
					})),
					loading: false,
				});

				logLevel <= 1 && console.log("[DEVICE HEALTH] Fetched", devices.length, "devices");
			},

			fetchErrors: async (deviceId, limit = 50) => {
				const { data, error } = await supabase
					.from("device_errors")
					.select("*")
					.eq("device_id", deviceId)
					.order("created_at", { ascending: false })
					.limit(limit);

				if (error || !data) {
					logLevel <= 3 && console.error("[DEVICE HEALTH] Failed to fetch errors:", error);
					return;
				}

				set({ errors: data as DeviceError[] });
				logLevel <= 1 && console.log("[DEVICE HEALTH] Fetched", data.length, "errors for device", deviceId);
			},

			fetchAllErrors: async (locationId, limit = 50) => {
				const { data, error } = await supabase
					.from("device_errors")
					.select("*")
					.eq("location_id", locationId)
					.order("created_at", { ascending: false })
					.limit(limit);

				if (error || !data) {
					logLevel <= 3 && console.error("[DEVICE HEALTH] Failed to fetch errors:", error);
					return;
				}

				set({ errors: data as DeviceError[] });
				logLevel <= 1 && console.log("[DEVICE HEALTH] Fetched", data.length, "errors for location", locationId);
			},

			fetchCriticalErrors: async (deviceId, limit = 20) => {
				const { data, error } = await supabase
					.from("device_errors")
					.select("*")
					.eq("device_id", deviceId)
					.eq("critical", true)
					.order("created_at", { ascending: false })
					.limit(limit);

				if (error || !data) {
					logLevel <= 3 && console.error("[DEVICE HEALTH] Failed to fetch critical errors:", error);
					return;
				}

				set({ criticalErrors: data as DeviceError[] });
				logLevel <= 1 && console.log("[DEVICE HEALTH] Fetched", data.length, "critical errors for device", deviceId);
			},

			fetchHealthHistory: async (deviceId, limit = 200) => {
				const { data, error } = await supabase
					.from("device_health")
					.select("*")
					.eq("device_id", deviceId)
					.order("created_at", { ascending: false })
					.limit(limit);

				if (error || !data) {
					logLevel <= 3 && console.error("[DEVICE HEALTH] Failed to fetch health history:", error);
					return;
				}

				set({ healthHistory: data as DeviceHealthRow[] });
				logLevel <= 1 && console.log("[DEVICE HEALTH] Fetched", data.length, "health rows for device", deviceId);
			},
		}),
		{ name: "DeviceHealthStore" },
	),
);

export default useDeviceHealthStore;

export const useDevices = () => useDeviceHealthStore((s) => s.devices);
export const useErrors = () => useDeviceHealthStore((s) => s.errors);
export const useCriticalErrors = () => useDeviceHealthStore((s) => s.criticalErrors);
export const useHealthHistory = () => useDeviceHealthStore((s) => s.healthHistory);
export const useUnhealthyDevices = () =>
	useDeviceHealthStore((s) => s.devices.filter((d) => d.status === "unhealthy"));
