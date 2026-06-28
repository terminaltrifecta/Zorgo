import { useEffect } from "react";
import { DeviceStore } from "@zorgo/native/store";
import { LocationStore } from "@zorgo/universal/store";

export function usePosLocationAccess({
  device,
}: {
  device: ReturnType<typeof DeviceStore.getState>["device"];
}) {
  useEffect(() => {
    if (!device?.location_id) return;
    LocationStore.getState()
      .initialize({ locationId: device.location_id })
      .catch((err) =>
        console.error("[Mount] LocationStore.initialize failed:", err),
      );
  }, [device?.location_id]);
}
