import { Worker } from "bullmq";
import { createBackendLog, device } from "@zorgo/backend/log";
import { supabase } from "../lib/supabase";

const connection = { url: process.env.REDIS_URL! };
const LIVENESS_DELAY_MS = 20 * 60 * 1000; // keep in sync with device-health.ts

const log = createBackendLog("background_workers");

// Dead man's switch consumer: fires when a device has missed heartbeats long enough to
// be offline. The staleness re-check guards against races — if a beat landed after the
// job was armed (or the device already recovered), the transition is cancelled.
export function registerDeviceLivenessWorker() {
	return new Worker(
		"device-liveness",
		async (job) => {
			const { deviceId } = job.data as { deviceId: number };

			const { data: row } = await supabase
				.from("health")
				.select("status, last_heartbeat_at, franchise_id, location_id")
				.eq("device_id", deviceId)
				.maybeSingle();

			if (!row || row.status === "offline") return;
			const last = row.last_heartbeat_at ? new Date(row.last_heartbeat_at).getTime() : 0;
			if (Date.now() - last < LIVENESS_DELAY_MS) return; // a fresh beat arrived — still alive

			const { error } = await supabase
				.from("health")
				.update({ status: "offline", updated_at: new Date().toISOString() })
				.eq("device_id", deviceId);
			if (error) throw new Error(error.message);

			log.run(
				{ device_id: deviceId, franchise_id: row.franchise_id, location_id: row.location_id },
				() => log.error(device.status_changed, { from: row.status, to: "offline", reason: "No heartbeat within liveness window" }),
			);
		},
		{ connection, drainDelay: 30, stalledInterval: 120_000 },
	);
}
