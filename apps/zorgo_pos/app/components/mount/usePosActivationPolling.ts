import { useEffect } from "react";
import { DeviceStore, SessionStore } from "@zorgo/native/store";

export function usePosActivationPolling(
  activation: ReturnType<typeof DeviceStore.getState>["activation"],
) {
  useEffect(() => {
    if (activation?.status !== "pending") {
      return;
    }

    const interval = setInterval(() => {
      void DeviceStore.getState()
        .refreshActivationStatus()
        .then((nextActivation) => {
          if (
            nextActivation?.status === "approved" ||
            nextActivation?.status === "claimed"
          ) {
            return SessionStore.getState().start(
              DeviceStore.getState().device ?? undefined,
            );
          }
          return undefined;
        })
        .catch((error) =>
          console.error("[Mount] Activation polling failed:", error),
        );
    }, 5000);

    return () => clearInterval(interval);
  }, [activation?.requestId, activation?.status]);
}
