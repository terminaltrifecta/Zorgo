import { useCallback, useState } from "react";
import { LocationStore } from "@zorgo/universal/store";
import { useDelivery } from "@zorgo/universal/hooks/hooks";
import type { Location } from "@zorgo/universal/interfaces";

type StatusSwitch = keyof Pick<Location, "force_close" | "delivery_paused">;

/**
 * The selected location's staff-controlled intake switches: force close, and a
 * delivery pause that only exists for franchises that deliver at all.
 */
export function useStoreStatus() {
	const location = LocationStore((s) => s.selectedLocation);
	const delivery = useDelivery();
	const [pending, setPending] = useState<StatusSwitch | null>(null);
	const [error, setError] = useState<string | null>(null);

	const locationId = location?.location_id;
	const write = useCallback(
		async (key: StatusSwitch, value: boolean) => {
			if (!locationId) return;
			setPending(key);
			setError(null);
			try {
				await LocationStore.getState().setLocationStatus(locationId, { [key]: value });
			} catch (e) {
				setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
			} finally {
				setPending(null);
			}
		},
		[locationId],
	);

	return {
		location,
		forceClosed: !!location?.force_close,
		deliveryConfigured: delivery.configured,
		deliveryPaused: delivery.configured && delivery.paused,
		setForceClosed: (closed: boolean) => write("force_close", closed),
		setDeliveryPaused: (paused: boolean) => write("delivery_paused", paused),
		pending,
		error,
	};
}
