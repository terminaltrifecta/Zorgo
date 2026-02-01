import { useEffect } from "react";
import { supabase } from "./supabase";

const DEFAULT_INTERVAL_MS = 2 * 60 * 1000;

export function useHeartbeat(
	deviceId: number | null,
	locationId: number | null,
	intervalMs: number = DEFAULT_INTERVAL_MS,
) {
	useEffect(() => {
		if (!deviceId) {
			return;
		}

		let cancelled = false;
		let inFlight = false;

		const ping = async () => {
			if (cancelled || inFlight) return;
			inFlight = true;
			try {
				await supabase
					.from("devices")
					.update({ last_seen: new Date().toISOString() })
					.eq("device_id", deviceId);

				if (locationId) {
					const { data } = await supabase
						.from("device_health")
						.select("id, created_at, status")
						.eq("device_id", deviceId)
						.eq("status", "online")
						.order("created_at", { ascending: false })
						.limit(1)
						.maybeSingle();

					const lastOnline = data?.created_at
						? new Date(data.created_at).getTime()
						: 0;
					const tooOld = Date.now() - lastOnline > 10 * 60 * 1000;

					if (!data || tooOld) {
						await supabase.from("device_health").insert({
							device_id: deviceId,
							location_id: locationId,
							status: "online",
						});
					}
				}
			} finally {
				inFlight = false;
			}
		};

		void ping();
		const handle = setInterval(ping, intervalMs);

		return () => {
			cancelled = true;
			clearInterval(handle);
		};
	}, [deviceId, locationId, intervalMs]);
}
