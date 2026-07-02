// ponytail: LogStore (interactions/track system) is deprecated and ready to delete — migrate all LogStore.track() callers then delete LogStore. See docs/Logging.md for architecture overview.

import { create } from "zustand";
import { apiFetch } from "../utils/api";
import type { HealthRow, HealthSnapshot } from "../log/health";
import useDeviceStore from "./DeviceStore";

const DEFAULT_INTERVAL_MS = 30_000;

// Module-level ref — single heartbeat interval per app; no multi-instance need.
let _interval: ReturnType<typeof setInterval> | null = null;

interface HealthState {
	health: HealthRow | null;
	heartbeatScheduled: boolean;
	lastHeartbeatAt: string | null;
	startHeartbeat: (collect: () => Promise<HealthSnapshot>, intervalMs?: number) => void;
	stopHeartbeat: () => void;
}

const useHealthStore = create<HealthState>()((set) => ({
	health: null,
	heartbeatScheduled: false,
	lastHeartbeatAt: null,

	startHeartbeat: (collect, intervalMs = DEFAULT_INTERVAL_MS) => {
		if (_interval) clearInterval(_interval);

		const beat = async () => {
			if (!useDeviceStore.getState().device?.device_id) return;
			try {
				const snapshot = await collect();
				const res = await apiFetch("/device-health", {
					method: "POST",
					body: JSON.stringify(snapshot),
				});
				if (!res.ok) return;
				const { data } = (await res.json()) as { data: HealthRow };
				set({ health: data, lastHeartbeatAt: new Date().toISOString() });
			} catch {
				// network failure — heartbeat stays scheduled, will retry on next tick
			}
		};

		void beat();
		_interval = setInterval(() => void beat(), intervalMs);
		set({ heartbeatScheduled: true });
	},

	stopHeartbeat: () => {
		if (_interval) { clearInterval(_interval); _interval = null; }
		set({ heartbeatScheduled: false });
	},
}));

export default useHealthStore;
