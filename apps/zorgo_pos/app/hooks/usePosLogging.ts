import { useEffect } from "react";
import { DeviceStore, SessionStore } from "@zorgo/native/store";
import { checkPOSHealth } from "@zorgo/native/utils/posHealthChecks";
import { LocationStore } from "@zorgo/universal/store";
import HealthStore from "@zorgo/universal/store/HealthStore";

const POS_HEARTBEAT_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

export function usePosLogging({
	device,
}: {
	device: ReturnType<typeof DeviceStore.getState>["device"];
}) {
	useEffect(() => {
		if (!device) return;
		HealthStore.getState().startHeartbeat(
			checkPOSHealth,
			POS_HEARTBEAT_INTERVAL_MS,
		);
		return () => HealthStore.getState().stopHeartbeat();
	}, [device]);
}
