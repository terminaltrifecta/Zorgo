import { useEffect } from "react";
import { DeviceStore } from "@zorgo/native/store";
import { LocationStore } from "@zorgo/universal/store";

/** Matches OrderStore's poll, so a switch flipped on another register lands here within a minute. */
const LOCATION_REFRESH_MS = 60_000;

export function usePosLocationAccess({
  device,
}: {
  device: ReturnType<typeof DeviceStore.getState>["device"];
}) {
  const locationId = device?.location_id;

  useEffect(() => {
    if (!locationId) return;
    LocationStore.getState()
      .initialize({ locationId })
      .catch((err) =>
        console.error("[Mount] LocationStore.initialize failed:", err),
      );

    const refresh = setInterval(() => {
      LocationStore.getState()
        .refreshLocation(locationId)
        .catch((err) => console.warn("[Mount] location refresh failed:", err));
    }, LOCATION_REFRESH_MS);
    return () => clearInterval(refresh);
  }, [locationId]);
}
